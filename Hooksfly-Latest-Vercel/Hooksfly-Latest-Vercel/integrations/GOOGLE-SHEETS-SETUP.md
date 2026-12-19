# Google Sheets integration

Follow **../SECURITY-SETUP.md**, sections 4–8, for signing-secret setup, receiver deployment and retiring old unsigned deployments.

Use the complete `Hooksfly-Google-Sheets.gs` source in the Apps Script project bound to your existing Sheet. Add `LEAD_SIGNING_SECRET` in Script Properties; preserve `HOOKSFLY_SHEET_ID` or run setupSheet from the target Sheet. New receiver requires signed POST envelopes from the Vercel backend. GET/JSONP receipts are disabled. Keep Sheet sharing Restricted.

Do not use the old browser-direct Google Script URL configuration. Deploying the receiver without configuring the Vercel API will stop enquiries. Prepare/test a new deployment before switching production.
