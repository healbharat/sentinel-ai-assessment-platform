# Phase C — Local Linux/Docker Setup & Production Activation Runbook

## 1. Local Windows Environment Setup (Manual Owner Steps — No Auto-Modification Performed)
Observed host state: `11th Gen Intel(R) Core(TM) i7-11850H` (16 logical CPUs, `15.73 GB RAM`, `494.04 GB` free disk), **`VirtEnabled: False`**, WSL2 not installed, Docker not installed.

1. **Enable Intel VT-x in BIOS / UEFI:**
   - Reboot → enter BIOS/UEFI (`F2`, `F10`, or `Del`).
   - Enable **Intel Virtualization Technology (VT-x)** and **VT-d** → Save & Exit.
2. **Install WSL2 & Ubuntu Linux (Elevated PowerShell):**
   ```powershell
   wsl --install -d Ubuntu-24.04
   ```
   Reboot when prompted and create your Linux user.
3. **Install Docker Desktop (WSL2 Backend):**
   - Install Docker Desktop for Windows and enable **Use the WSL 2 based engine** + Ubuntu integration.
   - Verify: `docker --version` and `docker run --rm hello-world`.
4. **Build & Verify Separated Execution Gateway + Compiler Image:**
   ```bash
   cd sandbox-service
   docker build -f Dockerfile.compiler -t sentinel-compiler-runner:1.1.0 .
   CODE_SANDBOX_SECRET="<64-hex-secret>" docker compose up -d
   ```

---

### 2. Free & Low-Cost Linux Hosting Options (Execution Gateway + Compiler Containers)
| Option | Monthly Cost | Isolation Capability | Resource Limits | Notes |
| :--- | :---: | :--- | :--- | :--- |
| **Oracle Cloud Always-Free VM (ARM/AMD)** | **$0 / mo** | Full Docker `--network=none --read-only --cap-drop=ALL --pids-limit` | 1–4 OCPU, 1–24 GB RAM | Best zero-cost Linux Docker host |
| **Hetzner / DigitalOcean Basic VPS** | **$4 – $6 / mo** | Full Docker / gVisor `runsc` | 1–2 vCPU, 2–4 GB RAM | Simple Docker Compose deployment |
| **Google Cloud Run Gen2 (`sandbox-service/`)** | **~$10 – $25 / mo** | gVisor + `--vpc-egress=all-traffic` deny-all firewall | 1–2 vCPU, 512 MiB–2 GiB | Managed scale-to-zero; requires GCP Billing |
| **Render Free Tier (Current Main API)** | **$0 / mo** | **Not suitable for untrusted compilers** (512 MB RAM, no Docker) | 512 MB RAM | Keep as Main Backend / Judge Orchestrator only |

---

### 3. Production Activation & Rollback Procedure
1. **Activation (Only After Linux Container Security Gate Passes):**
   - Verify `docker run --rm --network=none --read-only --cap-drop=ALL sentinel-compiler-runner:1.1.0` blocks outbound `curl`/DNS and rootfs writes.
   - Configure HTTPS ingress in front of `execution-gateway:8090` (never expose Docker socket).
   - Set `CODE_SANDBOX_URL=https://<gateway-host>/execute` and `CODE_SANDBOX_SECRET` on Render (`sentinel-ai-backend-03mr.onrender.com`).
   - Deploy `server/index.js`, `firestore.rules`, and Firebase Hosting from `feature/enterprise-coding-assessment-engine`.
2. **Emergency Shutdown / Rollback (< 30 seconds):**
   - Set `CODE_SANDBOX_EMERGENCY_DISABLE=true` (or unset `CODE_SANDBOX_URL`) on Render → automated execution immediately returns `503 SANDBOX_DISABLED` and marks submissions `PENDING_EVALUATION` without losing candidate code or assigning incorrect `0` marks.
