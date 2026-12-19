# HooksFly performance update

This ZIP includes the earlier security changes AND the performance changes. Use this full package instead of combining individual files from the older ZIP. Current live website has not been pushed, changed or deployed.

## What changed

| Area | Before | Updated |
| --- | --- | --- |
| Total 11-video file size | 33,809,669 bytes (33.81 MB) | 27,971,965 bytes (27.97 MB), 17.3% smaller |
| Initial video requests | Each card has src + metadata preload | No video src initially; source attached only when card/section visible |
| Carousel copies | Each copy can load media | Copies start source-free, too |
| Offscreen videos | Paused but retain media | Pause, release src after 15 seconds offscreen |
| Background/offscreen animation | Animation loop keeps being scheduled | Stops when carousel is outside viewport or page hidden |
| Data saver / reduced motion | Videos can play automatically | Manual controls remain, autoplay disabled |
| Video placeholders | No poster | Small first-frame JPEG posters |
| Video cache | No explicit policy in repo | Content-hashed filenames, 1-year immutable cache |
| Images, JS and CSS cache | No explicit policy in repo | 1-hour cache with revalidation; CSS/JS URLs contain content version |
| HTML | No explicit policy in repo | Revalidate, so new releases are discovered |
| Enquiry API | no-store | Preserved no-store; no private-data response caching |
| Repeated signed receiver request | Sheet duplicate search | Fast saved-receipt cache check; persistent duplicate search retained after cache eviction |

Video compression is lossy (H.264 CRF 28; AAC audio up to 96 kbps); duration, aspect ratio and audio streams were checked. Review visual/audio quality in Preview before publishing. Small poster files are additional to the video sizes above. Visible videos still consume bandwidth; lazy loading does not make all media free or guarantee a specific speed score.

## Screenshots: which recommendations apply?

1. **Database indexes:** No SQL/Postgres database exists, so SQL migrations, EXPLAIN and connection pool configuration are not applicable. Google Sheets remains the lead store. Cache accelerates repeated authenticated requests, not arbitrary first-time lookups. First-time enquiry duplicate checks still search the submission-ID column and writes use a script-wide lock. This architecture has not been certified for high submission concurrency.
2. **Caching:** Static asset policy and versioned media are configured. Lead responses stay uncached. No user identity or enquiry data is returned by the public config GET. Redis is used for rate limiting/token replay control, not as an unscoped shared cache of personal details.
3. **Load tests:** Local mixed-route burst test was run; k6 script is included for a longer mock run. No real Google/Turnstile/Redis traffic and no production load tests were performed.
4. **Host scaling:** Keep current Vercel architecture. No Kubernetes, extra server or paid plan was purchased. Account plan limits are unknown and require dashboard checks before setting traffic targets. No promise of 10x production capacity.

## Automated local results

`npm test`: 6 regression tests passed, covering existing security checks plus lazy media behavior, resource release, data saver/reduced motion, content hashes, cache policy and JS/CSS version URLs.

`npm run test:load`: short burst stages against a loopback Node HTTP fixture using the actual Vercel handler, mocked in-memory Redis, fake Turnstile answers and an in-memory receiver. Mock receiver verifies signatures but does not replace the separate Apps Script regression tests. Each user reads homepage, JS, public config, then submits one fake enquiry. Small 25ms think times separate requests. It is NOT an internet/browser test or a Google Apps Script capacity benchmark.

| Concurrent test users | Requests | p95 request time | Failures |
| --- | --- | --- | --- |
| 1 | 4 | 8.36 ms | 0 |
| 10 | 40 | 9.82 ms | 0 |
| 25 | 100 | 27.8 ms | 0 |
| 50 | 200 | 21.39 ms | 0 |
| 100 | 400 | 59.39 ms | 0 |

Total: 744 requests, 186 mock enquiries; zero external writes. Local fixture latency excludes provider network latency, cold starts, CDN behavior and real Sheet locking. The test did not find a production breaking point.

### Repeat without k6

Node 24, in this folder:

```sh
npm test
npm run test:load
```

No npm dependencies are required. Loopback-only fixture starts/stops automatically. Results go to `tests/load/results.json`.

### Optional longer k6 test

k6 was not installed here, so this included script has not been executed with k6.

Terminal 1:

```sh
node tests/load/mock-server.cjs
```

Terminal 2 (with k6 installed):

```sh
k6 run tests/load/k6-local.js
```

Fixed target is 127.0.0.1:4173. It ramps 20 → 50 → 100 → 0 virtual users, checks p95 under 500ms and HTTP failure rate under 1%. It sends only one fake enquiry per VU to keep rate-limit behavior separate from read throughput. Restart fixture between runs to clear counters. Never upload this fixture to production; `.vercelignore` excludes tests/scripts/docs. Never replace the local target with the live site.

## Deployment: protect the existing form

1. Follow **SECURITY-SETUP.md** for Preview branch, Turnstile/Redis keys, signing secret and a new Apps Script deployment. These remain mandatory. Do not overwrite production files before configuration.
2. Keep the existing live website/old receiver running until secure Preview submission succeeds and one row is visible in the actual Sheet.
3. Use Node 24 / Framework Other / blank build command / output `.`; Vercel root is the folder containing `index.html` and `api`.
4. Include `video-loading.js`, the entire `assets/media` folder and new index/app/vercel files. HTML no longer uses `assets/videos`; removing that old folder is optional on an existing repo, but saves source storage.
5. Full-browser Preview checks: all 11 videos/posters, sound controls, left/right scrolling, touch drag, return after background, mobile size, form bot challenge, exactly one saved test row, fonts and Meta Pixel. A real browser executable was unavailable in the preparation environment, so these visual checks remain outstanding.
6. Verify deployed Network headers: hashed media immutable; API no-store; repeat asset requests reuse browser cache. Test a new deployment shows changed CSS/JS. Do not cache a success response as proof of a saved lead.
7. Promote tested version with Production env set; submit one production test lead and verify row; archive old unsigned Apps Script deployments promptly.

### Updating assets later

Never overwrite a content-hashed media file with different bytes under the same name. Give replacement media a new hash filename and update HTML/poster URLs. For JS/CSS changes, run `python scripts/version-assets.py` before deploy. Unchanged assets retain stable URLs and can be reused from cache; HTML revalidates each visit.

## Capacity plan / remaining checks

| Possible bottleneck | Current guard / next step |
| --- | --- |
| Video transfer bandwidth | Compressed lazy media; check Vercel transfer dashboard and client Network. A visitor watching all clips can still download substantial data. |
| Vercel function invocations, timeout and concurrency | Check actual plan/usage. Code allows 60s function duration but provider limits must support it; downstream Google request timeout is 20s. |
| Google Apps Script quotas, first-time lookup and global lock | Retained lock and persistent dedup protect integrity. Measure on a separate test Sheet before claiming submission capacity. Move lead storage to a transactional database with a UNIQUE request ID if real traffic requires it; this is a separate migration, not silently applied. |
| Redis request limits, latency and spend | Check Upstash metrics; submission processing makes several bounded REST calls. Storage failure rejects submissions rather than bypassing protection. |
| Protective enquiry caps | 10 POST attempts/IP/10min; 300 verified submission attempts total/hour. These are policy caps, not capacity measurements; tune only after evaluating real provider quotas and spam risk. |

No database migration, paid upgrade, real-account load test or deployment was performed. Infrastructure plan prices/limits are intentionally not guessed.

References: https://vercel.com/docs/caching/cache-control-headers ; https://grafana.com/docs/k6/latest/using-k6/thresholds/
