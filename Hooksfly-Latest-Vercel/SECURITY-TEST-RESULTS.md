# Validation results

Prepared from repository commit e04c2fea95a0f0140de6811e8c842c0935087a45.

`npm test`: 4 suites of security checks passed (Node native test runner):

1. Strict string types, maximum lengths, phone syntax, consent, enum services/volume, UUIDs, honeypot and unknown/protected fields.
2. Apps Script receiver rejects unsigned, modified, expired and invalid signed payloads without writing rows.
3. Signed retries deduplicate, spreadsheet formula escaping works, public GET/status does not search the Sheet.
4. Vercel API rejects wrong origins, invalid bot checks, wrong hostname, replayed tokens, excess rate limits and unsuccessful receiver receipts. Valid request sends a correctly signed envelope. Missing configuration fails closed.

JavaScript syntax checks passed for browser and API code. Google Apps Script executed in a local VM with mocked Google services. External verification/Redis/Google requests were mocked; no production rows were written.

A real browser UI/CSP test could not run because this environment's browser executable is unavailable. Actual Turnstile widget, Meta Pixel, mobile rendering, Vercel deployment routing/headers, trusted-IP handling and real Google/Redis responses must be verified in Preview using SECURITY-SETUP.md. No claim of complete production security or zero downtime for in-flight form submissions is made. The current website has not been changed or deployed.

Performance update: `npm test` now runs 6 tests including video/cache regression checks. See PERFORMANCE-SETUP.md for the separate local mixed-route load test and its limitations.
