# Sentinel AI — Company Email Configuration (BYOE) Guide

**Target Audience:** Organization Admins, IT Administrators, and HR Operations.  
**Configuration Route:** **Organization Settings > Email Configuration**

---

## 1. Overview of Bring-Your-Own-Email (BYOE)

Sentinel AI enables every company, college, and training center to connect its existing corporate email mailbox. When candidates receive assessment invitations, exam reminders, interview booking links, official offers, and onboarding instructions, emails are sent directly from your approved corporate address (e.g. `careers@yourcompany.com`).

**Security Guarantee:**
- Credentials are encrypted with **AES-256-GCM** using a tenant-unique PBKDF2 salt.
- Plaintext passwords are never stored in Firestore documents, logs, or browser storage.
- Private IP ranges and loopback interfaces (SSRF) are strictly prohibited.

---

## 2. Option 1: Gmail / Google Workspace (Recommended)

Google requires an **App Password** when connecting via SMTP with Two-Factor Authentication (2FA) enabled.

### Setup Instructions:
1. Log into your Google Account (e.g. `recruitment@company.com`).
2. Go to [Google Account Security](https://myaccount.google.com/security).
3. Ensure **2-Step Verification** is turned ON.
4. Search for or click **App Passwords** ([direct link](https://myaccount.google.com/apppasswords)).
5. Under "App name", enter `Sentinel AI Assessment Platform`. Click **Create**.
6. Google will display a 16-character code (e.g. `abcd efgh ijkl mnop`).
7. Return to Sentinel AI **Email Configuration**:
   - **Provider:** Select `Gmail / Google Workspace`.
   - **Sender Display Name:** e.g. `NexGen Careers Team`.
   - **Sender Email Address:** `recruitment@company.com`.
   - **App Password / Secret Credential:** Paste the 16-character code without spaces.
8. Click **Save Configuration**, then click **Send Test Email** to verify the connection.

*Daily Quota Notice:* Google Workspace accounts have a sending limit of ~500–2,000 emails/day. Sentinel AI tracks sending volume to prevent account rate-limiting.

---

## 3. Option 2: Microsoft 365 / Outlook

For organizations using Microsoft 365 or Outlook for business:
- **Provider:** Select `Microsoft 365 / Outlook`.
- **SMTP Host:** `smtp.office365.com`
- **Port:** `587` (STARTTLS)
- **Sender Email:** `hr@company.com`
- **Username:** `hr@company.com`
- **Credential:** Microsoft 365 App Password or Modern Auth Client Secret.
- Ensure SMTP AUTH is enabled for the mailbox in the Microsoft 365 Admin Center.

---

## 4. Option 3: Custom Corporate SMTP

For companies hosting dedicated mail servers (Postfix, Sendgrid, Amazon SES, Exchange):
- **SMTP Host:** e.g., `mail.company.com` or `smtp.sendgrid.net`.
- **SMTP Port:** `587` (STARTTLS) or `465` (SSL/TLS).
- **TLS Configuration:** Enforced TLS 1.2+.
- **SSRF Restriction:** Hostname must resolve to a public internet address. IP addresses in `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, or `192.168.0.0/16` will be automatically rejected.

---

## 5. Verifying & Rotating Credentials

1. **Send Test Email:** Enter your work email address in the "Test Recipient" box and click **"Send Test Handshake"**. Confirm receipt of the test message.
2. **Credential Rotation:** Whenever your corporate mailbox password is changed, go to Email Configuration, click **"Rotate Credential"**, enter the new secret, and click **Save**.
3. **Delivery Fallback:** If an SMTP server experiences downtime, email notifications are queued with exponential backoff retries. The candidate's in-app portal notifications remain 100% active and unblocked.
