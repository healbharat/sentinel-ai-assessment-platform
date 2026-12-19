# Sentinel AI — Isolated Code Execution Service Architecture & Cost Estimate

## 1. Security Architecture
* **Default Fail-Closed:** The main backend (`server/sandboxClient.js`) keeps automated code execution **disabled (`503 SANDBOX_DISABLED`)** whenever `CODE_SANDBOX_URL` or `CODE_SANDBOX_SECRET` is unset. Node `vm` and `new Function` fallbacks are permanently removed from the main backend and browser.
* **Isolation Boundary:**
  * **Cloud Run Gen2 (gVisor) + Deny-All Egress VPC:** Deploy `sandbox-service/Dockerfile` on Cloud Run Gen2 (`--execution-environment=gen2`, `--vpc-egress=all-traffic` attached to a VPC connector with a firewall rule denying all outbound `0.0.0.0/0` egress, `--no-allow-unauthenticated`, and a dedicated zero-privilege service account).
  * **Docker Host Option:** Set `SANDBOX_RUNTIME=docker` to wrap each submission in `docker run --rm --network=none --read-only --cap-drop=ALL --security-opt=no-new-privileges:true --pids-limit=16 --memory=128m --cpus=0.5`.
  * **Process Isolation:** Child runner spawns with `env: {}` (no host secrets), `--max-old-space-size=64`, strict timeout (`<= 3000ms`), `64 KB` output cap, and automatic temp-dir cleanup.

## 2. Deployment Commands (Owner / DevOps)
```bash
# Build & push container
gcloud builds submit ./sandbox-service --tag gcr.io/assessment-platform-2bfc2/sentinel-sandbox:latest

# Deploy isolated Cloud Run Gen2 service (zero public access, zero egress)
gcloud run deploy sentinel-sandbox \
  --image gcr.io/assessment-platform-2bfc2/sentinel-sandbox:latest \
  --region europe-west1 \
  --execution-environment gen2 \
  --no-allow-unauthenticated \
  --memory 512Mi --cpu 1 --concurrency 4 --max-instances 10 \
  --set-secrets CODE_SANDBOX_SECRET=CODE_SANDBOX_SECRET:latest
```

## 3. Infrastructure Requirements & Estimated Monthly Operating Costs (Pilot Scale)
| Component | Specification | Estimated Cost (USD/mo) |
| :--- | :--- | :---: |
| **Cloud Run Gen2 (`sentinel-sandbox`)** | 1 vCPU, 512 MiB RAM, scale-to-zero (`min-instances=0`), ~50k executions/mo | $2 – $8 |
| **Serverless VPC Access + Deny-All Firewall** | `e2-micro` connector for egress lockdown (optional if using Cloud Run internal-only) | $7 – $15 |
| **Artifact Registry + Secret Manager** | Container image storage (< 500 MB) + 1 HMAC secret | $0.50 – $2 |
| **Total Estimated Pilot Sandbox Cost** | | **~$10 – $25 / month** |
