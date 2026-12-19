# HooksFly security update — installation

Website offline karni zaroori nahi hai. Current production ko chalne do; pehle Preview deployment mein setup/test karo, phir promote karo. Sirf files upload karna enough nahi hai: neeche diye secrets/services aur Apps Script deploy karna mandatory hai. Missing settings mein form intentionally submit nahi karega; page phir bhi load hoga.

## 1. Files kahan upload karni hain

ZIP mein `Hooksfly-Latest-Vercel` complete website folder hai, videos/images included.
Existing GitHub repo mein isi folder ki files replace/add karo. `api`, `lib`, `pixel.js`, `package.json`, `leads.js`, `index.html`, `vercel.json` sab chahiye. Vercel ka **Root Directory = Hooksfly-Latest-Vercel**, Framework Preset = Other, Build Command blank, Output Directory = `.`. Agar tumhare repo mein index.html already root par hai, ZIP ke folder ke andar ki files root par upload karo aur Root Directory blank rakho. `api` aur `index.html` ek level par hone chahiye.

GitHub push production auto-deploy trigger kar sakta hai. Isliye pehle new branch/Preview use karo; setup complete hone se pehle production branch replace mat karo.

## 2. Cloudflare Turnstile

1. https://dash.cloudflare.com/ par Turnstile widget create karo, Managed mode.
2. Actual website domain, www domain (agar use hota hai), aur selected preview hostname add karo.
3. Site Key aur Secret Key copy karo. Secret GitHub, config.js ya chat mein paste mat karo.
4. Production ke liye real keys use karo, documented test keys nahi.

Turnstile verification backend par hoti hai; returned hostname aur action `lead` bhi validate hote hain.

## 3. Upstash Redis

https://console.upstash.com/ par Redis database create karo. REST URL aur REST Token Vercel mein add karne hain. Token private hai. Paid plan enable karne se pehle provider ki limits/pricing check karo.

Limits: IP ke liye 10 POST attempts / 10 minutes; verified submissions ka shared ceiling 300 / hour. Limits atomic Redis counters se enforce hote hain, process memory se nahi. Shared office/mobile IP ke genuine users limits share karenge. Traffic ke hisab se `api/leads.js` mein tune kar sakte ho. IP plaintext store nahi hota; HMAC digest wale keys automatically expire hote hain. Storage/verification unavailable ho to submissions fail closed.

## 4. Signing secret generate karo

VS Code terminal mein:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

64-character output private rakho. Exactly same value Vercel `LEAD_SIGNING_SECRET` aur Apps Script Property `LEAD_SIGNING_SECRET` mein lagani hai. Is secret ko repo mein commit mat karo.

## 5. Google Apps Script update

1. Existing Google Sheet ke Extensions → Apps Script open karo.
2. Existing source ka private backup lo. `integrations/Hooksfly-Google-Sheets.gs` ka COMPLETE content `Code.gs` mein replace karo. `hooksfly-google-script.txt` same source ka convenient copy hai; dono ek project mein paste mat karo.
3. Project Settings → Script Properties mein `LEAD_SIGNING_SECRET` add karo.
4. Existing `HOOKSFLY_SHEET_ID` property preserve karo. Agar missing hai, target Sheet se `setupSheet` run karo; existing lead rows delete nahi hote.
5. Deploy → New deployment → Web app → Execute as Me → access Anyone. Naya `/exec` URL note karo. Public access yahan required hai; receiver valid HMAC signature ke bina write reject karta hai.
6. Naya secure deployment Preview backend ke saath test karo. Production switch ke turant baad **Deploy → Manage deployments mein purane unsigned deployments archive karo**. Old endpoint public repo history mein known hai; use active chhodne se bypass rahega.
7. Sheet sharing Restricted rakho. Sirf required team members ko access do.

HMAC signed timestamp 2 minutes ke liye valid hai; request IDs sheet mein deduplicate hote hain. Signed retries row duplicate nahi karte. Public GET/status/JSONP disabled hai. Sheet search ab sirf authorized signed submissions ki duplicate check mein hoti hai.

## 6. Vercel environment variables

Project → Settings → Environment Variables. Preview aur Production scope mein correct values set karo:

| Variable | Value |
| --- | --- |
| ALLOWED_ORIGINS | `https://yourdomain.com,https://www.yourdomain.com` — exact origins, no trailing slash; Preview test ke liye selected preview origin bhi add karo |
| TURNSTILE_SITE_KEY | Public site key |
| TURNSTILE_SECRET_KEY | Private Turnstile secret |
| GOOGLE_SCRIPT_URL | Step 5 ka NEW secure `/exec` URL |
| LEAD_SIGNING_SECRET | Step 4 ka private 64-character value |
| UPSTASH_REDIS_REST_URL | Redis REST HTTPS URL |
| UPSTASH_REDIS_REST_TOKEN | Private Redis REST token |

Actual domains se examples replace karo. Public config GET `/api/leads` se sirf Site Key milti hai; baaki credentials server-side rehte hain. Origin validation CSRF defense hai; bots ke liye bot verification/rate limits separately implemented hain. Vercel-specific trusted client-IP header use hota hai; different host par deploy karne se pehle proxy/IP handling review required hai.

Environment variables change ke baad deployment redeploy karo. Double-click index.html / VS Code Live Server se backend test nahi hoga; Vercel Preview use karo.

## 7. Preview verification — production switch se pehle

- Page mobile/desktop par load ho, videos/font work karein.
- Book a Call se form aur Turnstile verification appear ho.
- Clearly labelled test enquiry submit karo. Success message aaye aur Sheet mein exactly one row ho.
- Sheet ka submitted data check karo; repeated same request ID duplicate row na banaye.
- Browser Network mein browser se sirf `/api/leads` request ho; Google Script endpoint/direct JSONP request nahi.
- DevTools Console mein CSP-related blocking/errors inspect karo. Meta Pixel tracking verify karo; configured hostnames change hone par CSP review karo.
- Invalid phone, missing consent, invalid bot token aur wrong origin backend reject kare.
- `/api/leads` missing settings par 503 return kare; frontend fake success nahi dikhata.
- Security headers deployed response par verify karo. CSP iframe/framing block karta hai; embedded site previews ki jagah full preview URL open karo.

Local automated tests: Node 24 install karke folder ke andar `npm test`. No third-party npm dependencies required. Tests mocked Google/Cloudflare/Redis use karte hain; live integration test replace nahi karte.

## 8. Go live — website offline kiye bina

1. Current site live rakho; new secure receiver aur Vercel Preview prepare karo.
2. Preview test pass hone par Production env confirm karke tested version promote/deploy karo.
3. Purane unsigned Apps Script deployments immediately archive karo.
4. Production par one clearly labelled test enquiry verify karo. Old cached pages form submit na kar paayen to visitors reload karein; website offline nahi hoti.
5. Issue aaye to secure deployment/configuration repair karo. Old unsigned receiver ko re-enable karna security fix ko undo karega. `hooksfly@gmail.com` contact fallback form error mein available hai.

## Implemented vs remaining

Implemented: same-origin backend, strict field allowlist/types, Turnstile verification, origin checks, shared rate limits, bot-token replay guard, timestamped HMAC signing, positive saved-receipt validation, retained retry IDs, formula escaping, disabled JSONP/public status scans, CSP and security headers, environment-file ignore rules.

Not yet activated by these files alone: provider accounts/keys, live Apps Script deployment, Sheet sharing verification, Vercel environment settings, production smoke tests. No external account changes, GitHub push or deployment was performed when preparing this package. Bot challenges/rate limits reduce abuse; they do not prevent all volumetric attacks. Configure Vercel edge/WAF protections and monitor provider quotas as needed.

Meta Pixel remains enabled, as on the existing site. A consent/privacy policy review is separate from these code security fixes. Existing policy does not explain Meta Pixel tracking.

## Technical references

- https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- https://upstash.com/docs/redis/features/restapi
- https://vercel.com/docs/functions/runtimes/node-js
- https://vercel.com/docs/headers/request-headers
- https://developers.google.com/apps-script/reference/utilities/utilities#computehmacsha256signaturevalue,-key,-charset
