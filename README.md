# IdentityShield AI — Final hackathon prototype

Starts with an empty screening history; the dashboard shows only recorded user screenings. A responsive document screening workspace with email/password authentication, Admin and Reviewer roles, approval/suspension/reactivation, database-backed accounts, admin activity logs, local OCR, document upload, camera capture, enhancement, MRZ/date checks, edge overlay, manual photo review, CSV reports and account-scoped local screening history.

## Run on your laptop (Windows, macOS, Linux)

**Requirements:** Node.js 22.13+ (recommended recent Node.js LTS supporting node:sqlite). No external OCR API, API key, npm install or Internet access is required to run locally.

1. Extract the ZIP and open its folder.
2. Windows: double-click `START-IDENTITYSHIELD.bat`. Or open a terminal in this folder and run:
   ```bash
   node local/server.mjs
   ```
3. Open http://127.0.0.1:3000 in Chrome. Keep the terminal open.
4. On first startup, the terminal prints a **new local administrator password** for admin123@gmail.com. Sign in using that password once. Hosted and local databases/credentials are independent. You can change your password in Account settings.
5. Register a fresh reviewer from the same login page. Sign in as admin and approve the reviewer. Sign out and sign in as approved reviewer.
6. For OCR, upload a synthetic/redacted PNG/JPG. Never upload confidential identity documents for a hackathon.
7. Stop the local server with Ctrl+C. Account data is persisted locally in .local-data/identityshield.sqlite (do not commit this folder).

To specify the local admin bootstrap password yourself before the first login, set LOCAL_ADMIN_PASSWORD in your shell before starting. It is not included in the archive; use a unique password. To change an existing password use Settings.

## Source structure

- public/: responsive UI, bundled Tesseract.js English model and WebAssembly, document analysis and account UI.
- app/api/[...path]/route.ts: hosted server account routes, login/registration/logout, role enforcement and sessions.
- drizzle/: ordered SQLite/D1 schema migrations.
- local/: portable Node HTTP/SQLite runtime and compiled API.
- tests/: automated account and document screening rule tests.

Cloud hosting uses Vinext with D1 and a secret DEMO_ADMIN_BOOTSTRAP (salt:PBKDF2 hash). The bootstrap password is never in the source ZIP. To rebuild the portable local API after modifying the TypeScript server, install project dependencies using npm ci, then run node scripts/compile-local.mjs. To build the hosted framework version use npm run build. Do not upload .local-data or test credentials.

## Security and limitations

Passwords are salted and hashed, server-issued sessions are stored as hashes and use HTTP-only cookies, roles and reviewer status are checked on API requests, and login attempts are rate limited. Email ownership has no email verification or automated reset in this prototype. The previous ChatGPT-profile system is not reused for password login; create a new account. The user interface, login and local processing workflows are designed for a hackathon, not independently security-audited production identity verification.

OCR reads text; the rule score and image quality overlay are not probabilities of forgery, government database verification or biometric authentication. Photo review is manual. Only synthetic or redacted documents should be used.
