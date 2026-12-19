/**
 * Sentinel AI — Execution Job Queue & Lifecycle Manager (Phase B)
 *
 * Lifecycle: QUEUED -> COMPILING -> RUNNING -> EVALUATING -> COMPLETED | CANCELLED | FAILED | PENDING_EVALUATION
 * Controls:
 *  - Global and per-organization concurrency/queue quotas
 *  - Duplicate job protection (idempotency hash within short window)
 *  - Job cancellation & status inspection
 *  - Transient network retry (1 retry) without retrying user compile/runtime errors
 */

import crypto from 'crypto';

const MAX_GLOBAL_CONCURRENT = 8;
const MAX_GLOBAL_QUEUED = 120;
const MAX_ORG_QUEUED = 30;
const DUPLICATE_WINDOW_MS = 3000;

let persistHook = null;
export function setJobPersistHook(fn) {
    persistHook = typeof fn === 'function' ? fn : null;
}

function persistJob(job) {
    if (!persistHook) return;
    Promise.resolve(persistHook({
        id: job.id,
        candidateUid: job.candidateUid,
        organizationId: job.organizationId,
        status: job.status,
        queueWaitMs: job.queueWaitMs,
        createdAt: new Date(job.createdAtMs).toISOString(),
        completedAt: job.completedAtMs ? new Date(job.completedAtMs).toISOString() : null,
        error: job.error || null
    })).catch(() => {});
}

const jobs = new Map();
const idempotencyCache = new Map();
const pendingQueue = [];
let activeGlobal = 0;

setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [id, job] of jobs.entries()) {
        if (job.updatedAtMs < cutoff) jobs.delete(id);
    }
    const dupCutoff = Date.now() - DUPLICATE_WINDOW_MS;
    for (const [k, info] of idempotencyCache.entries()) {
        if (info.createdAtMs < dupCutoff) idempotencyCache.delete(k);
    }
}, 60000).unref();

function pumpQueue() {
    while (activeGlobal < MAX_GLOBAL_CONCURRENT && pendingQueue.length > 0) {
        const next = pendingQueue.shift();
        if (!next || next.job.status === 'CANCELLED') continue;
        activeGlobal++;
        runJobWrapper(next);
    }
}

async function runJobWrapper({ job, executor }) {
    try {
        if (job.status === 'CANCELLED') return;
        job.status = 'COMPILING';
        job.queueWaitMs = Date.now() - job.createdAtMs;
        job.updatedAtMs = Date.now();
        persistJob(job);

        job.status = 'RUNNING';
        job.updatedAtMs = Date.now();

        let result = await executor(job.abortController.signal);
        if (result?.verdict === 'INFRASTRUCTURE_UNAVAILABLE' && !job.abortController.signal.aborted) {
            // Single transient retry for worker network hiccup
            result = await executor(job.abortController.signal);
        }

        if (job.status === 'CANCELLED') return;
        job.status = 'EVALUATING';
        job.updatedAtMs = Date.now();

        job.result = result;
        job.status = result?.disabled || result?.verdict === 'PENDING_EVALUATION'
            ? 'PENDING_EVALUATION'
            : 'COMPLETED';
        job.completedAtMs = Date.now();
        job.updatedAtMs = Date.now();
        persistJob(job);
        job.resolve(result);
    } catch (err) {
        if (job.status !== 'CANCELLED') {
            job.status = 'FAILED';
            job.error = err?.message || 'Execution failed';
            job.updatedAtMs = Date.now();
            persistJob(job);
            job.reject(err);
        }
    } finally {
        activeGlobal = Math.max(0, activeGlobal - 1);
        pumpQueue();
    }
}

export function enqueueExecutionJob({ candidateUid, organizationId = 'default', dedupKey, executor }) {
    if (dedupKey) {
        const existing = idempotencyCache.get(dedupKey);
        if (existing && (Date.now() - existing.createdAtMs) < DUPLICATE_WINDOW_MS) {
            const existingJob = jobs.get(existing.jobId);
            if (existingJob && existingJob.status !== 'CANCELLED') {
                return { jobId: existingJob.id, promise: existingJob.promise, deduplicated: true };
            }
        }
    }

    if (pendingQueue.length >= MAX_GLOBAL_QUEUED) {
        const err = new Error('SANDBOX_QUEUE_FULL');
        err.statusCode = 429;
        throw err;
    }

    const orgQueuedCount = pendingQueue.filter(item => item.job.organizationId === organizationId).length;
    if (orgQueuedCount >= MAX_ORG_QUEUED) {
        const err = new Error('ORG_EXECUTION_QUOTA_EXCEEDED');
        err.statusCode = 429;
        throw err;
    }

    const jobId = `job_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    let resolveFn, rejectFn;
    const promise = new Promise((res, rej) => {
        resolveFn = res;
        rejectFn = rej;
    });

    const job = {
        id: jobId,
        candidateUid,
        organizationId,
        status: 'QUEUED',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
        queueWaitMs: 0,
        abortController: new AbortController(),
        resolve: resolveFn,
        reject: rejectFn,
        promise,
        result: null,
        error: null
    };

    jobs.set(jobId, job);
    persistJob(job);
    if (dedupKey) {
        idempotencyCache.set(dedupKey, { jobId, createdAtMs: Date.now() });
    }

    pendingQueue.push({ job, executor });
    pumpQueue();

    return { jobId, promise, deduplicated: false };
}

export function getExecutionJob(jobId, requesterUid, isPrivileged = false) {
    const job = jobs.get(jobId);
    if (!job) return null;
    if (!isPrivileged && job.candidateUid !== requesterUid) return null;
    return {
        id: job.id,
        status: job.status,
        queueWaitMs: job.queueWaitMs,
        createdAt: new Date(job.createdAtMs).toISOString(),
        completedAt: job.completedAtMs ? new Date(job.completedAtMs).toISOString() : null,
        error: job.error
    };
}

export function cancelExecutionJob(jobId, requesterUid, isPrivileged = false) {
    const job = jobs.get(jobId);
    if (!job) return false;
    if (!isPrivileged && job.candidateUid !== requesterUid) return false;
    job.status = 'CANCELLED';
    job.updatedAtMs = Date.now();
    job.abortController.abort();
    job.reject(new Error('EXECUTION_CANCELLED'));
    return true;
}

export function getQueueStats() {
    return {
        activeGlobal,
        queuedGlobal: pendingQueue.length,
        trackedJobs: jobs.size,
        maxGlobalConcurrent: MAX_GLOBAL_CONCURRENT,
        maxGlobalQueued: MAX_GLOBAL_QUEUED,
        maxOrgQueued: MAX_ORG_QUEUED
    };
}
