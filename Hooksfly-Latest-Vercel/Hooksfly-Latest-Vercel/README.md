# HooksFly website

Complete website with static assets and Vercel Node.js enquiry API.

Read **SECURITY-SETUP.md** before deployment. The secure form requires configured Turnstile, Upstash Redis, Vercel environment variables and the updated signed Google Apps Script receiver. Files alone do not activate the protection. Deploying before configuration will leave the page available but prevent enquiries.

Vercel Root Directory: this folder (the folder containing index.html and api/).
Framework: Other. No build command. Output directory: `.`.
Node.js: 24. Run `npm test` for mocked security regression tests.

No confidential secrets belong in config.js or GitHub. `.env.example` lists required settings without actual credentials. Upload the Apps Script receiver from `integrations/Hooksfly-Google-Sheets.gs`; it does not run on Vercel.

Performance update: read **PERFORMANCE-SETUP.md** for compressed lazy videos, static cache policies, local load-test results and scaling limits.
