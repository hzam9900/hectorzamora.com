# Contact form Worker

The static English and Spanish forms submit JSON to the Cloudflare Worker at `https://contact-api.hectorzamora.com`. The Worker validates each submission and sends it through Resend to the fixed mailbox `form@hectorzamora.com`.

## Configuration

1. Install Wrangler CLI 4.36.0 or later (the Cloudflare rate-limit binding requires it) and authenticate with `npx wrangler login`.
2. From the repository root, use `wrangler-contact.toml`. Replace `namespace_id = "1001"` with a positive numeric namespace ID unique to this Cloudflare account. This binding permits five requests per client IP per 60 seconds. Cloudflare documents that the binding is approximate and local to each Cloudflare location.
3. Set `ALLOWED_ORIGINS` in `wrangler-contact.toml` to the exact production origins that serve the site, comma separated. Keep scheme and host exact. Add a development origin only in a local, uncommitted config if needed.
4. In Cloudflare, configure the Worker custom domain `contact-api.hectorzamora.com` (DNS must be in the relevant Cloudflare zone). If you choose a different Worker hostname, update `CONTACT_ENDPOINT` near the contact-form handler in `assets/js/main.js`.
5. In the Resend dashboard, verify `updates.hectorzamora.com`, use Resend Forge for sending, and set TLS to Opportunistic. Turn open and click tracking off. Receiving is not needed. Ensure the sending domain shows verified/active before testing. Create a sending-only API key restricted to that domain.
6. Add the key as a Worker secret; never put it in source files:

   ```powershell
   npx wrangler secret put RESEND_API_KEY --config wrangler-contact.toml
   ```

   Paste the secret only into Wrangler's prompt. The secret is not stored in this repository.

## Deploy manually

From the repository root, after configuring the namespace, origin list, Worker hostname, and secret:

```powershell
npx wrangler deploy --config wrangler-contact.toml
```

This command publishes only the Worker. Do not run it until you intend to deploy. No deployment was performed as part of this change.

## Test locally

Start the Worker from the repository root:

```powershell
npx wrangler dev --config wrangler-contact.toml
```

The Worker will run at `http://localhost:8787`. A local page served from `http://127.0.0.1:5500` or another host must be added to a local `ALLOWED_ORIGINS` value; do not add it to production unless intended. Local Wrangler may not execute Cloudflare's deployed rate-limit behavior exactly. Set a local `RESEND_API_KEY` secret via `.dev.vars` only if you intend to make real sends; keep that file untracked and delete it afterward. Better for initial tests: use a mock Resend endpoint or test the validation failures below, which do not send email.

Successful end-to-end testing requires a valid Resend key, verified/active domain, and the sender accepted by that Resend account. Submit the form in each language and confirm receipt at `form@hectorzamora.com`; check the Resend email log for the provider response. Do not treat the HTTP success alone as proof of inbox delivery.

Useful negative checks:

```powershell
$body = '{"name":"Hector","org":"","email":"visitor@example.com","topic":"Other","message":"Test","locale":"en","website":""}'
Invoke-RestMethod -Method Post -Uri 'http://localhost:8787' -Headers @{ Origin = 'https://hectorzamora.com' } -ContentType 'application/json' -Body $body
```

Then check invalid email/blank required fields (expect `400`), an unlisted `Origin` (expect `403`), wrong content type (`415`), an oversized JSON body (`413`), and repeat more than five valid attempts from the same client in a minute (`429`). A non-empty `website` honeypot returns a quiet `{ "ok": true }` without sending.

For a production-origin check without sending an email, send an invalid payload to `https://contact-api.hectorzamora.com` with `Origin: https://hectorzamora.com`; expect a CORS-enabled `400`. An unlisted origin should return `403` without `Access-Control-Allow-Origin`.

## Sender and email behavior

The Worker uses the fixed sender `Héctor Zamora Contact <contact@updates.hectorzamora.com>`, fixed recipient `form@hectorzamora.com`, and the validated visitor email as `reply_to`. Browser data cannot choose or override the recipient. Resend requires the From address to be on a verified domain, so an address on the verified subdomain `updates.hectorzamora.com` is eligible; it does not rely on authorization of an address at the root domain. Use a sending-only key restricted to that subdomain. This repository cannot inspect account-level verification or send permission, so confirm the exact From address with an authenticated test send before launch. The key remains the runtime secret `RESEND_API_KEY`.

The Worker sends plain text and escaped HTML and requests disabled open/click tracking. Set Opportunistic TLS and Forge status in Resend's domain settings. Forge activation requires its DNS record to verify; the exact DNS value is account-specific and must be copied from the Resend dashboard. Keep the existing MX records because receiving is not part of this integration.

## Limits and security notes

- Origin allowlisting is enforced in the Worker and reflected in CORS responses. CORS is not authentication; rate limiting, validation, and the honeypot are also applied.
- Request body is capped at 8 KiB, fields are length-limited, the email is checked, topics and locale are allowlisted, and unknown fields are rejected.
- Cloudflare's built-in rate limiter is approximate and per location, not a strict global quota.
- The recipient is hard-coded server-side. Resend errors and credentials are never returned to the browser.
- The browser displays generic localized failure text. Inspect Worker logs and Resend logs for operational troubleshooting; never log the API key or full message contents.
