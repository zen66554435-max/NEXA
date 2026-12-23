# NEXA integrations and deployment setup

## Supabase

NEXA uses the existing Supabase project for Auth, Postgres, and Storage. Keep this project; do not create a replacement.

Set these in Vercel for Preview and Production as appropriate:

| Variable | Scope | Source |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser | Supabase Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser | Supabase API Keys → publishable key (legacy anon key is accepted) |
| `SUPABASE_URL` | Server | Same project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase API Keys → secret/service_role key |

Never prefix a secret/service-role key with `VITE_`, never place it in browser code, and never commit actual values.

## Video provider decision

Official public pricing snapshot reviewed on 2026-12-23. Re-check provider calculators before launch; costs depend on resolution, retention, actual delivered segments, buffering, and traffic.

| Provider | Storage | Delivery | Notes |
|---|---:|---:|---|
| Cloudflare Stream | $5 per 1,000 stored video minutes/month | $1 per 1,000 delivered minutes | Ingress and encoding are free; bandwidth is included with no separate egress fee. On-demand and live video are billed by the same minute model. WebRTC live delivery billing began Oct 15, 2026. |
| Mux Basic (up to 720p) | Starts at $0.0024 per stored minute/month | First 100,000 delivery minutes/month free, then starts at $0.0008/min | Basic input/encoding is free and is on-demand only. Free plan: up to 10 stored videos; Pay-as-you-go: no storage limit and $20 monthly usage credit. Signed URLs are free. |

**Current implementation decision: Mux for on-demand uploads, LiveKit for live rooms.** The Mux Basic signed-playback and webhook pipeline is wired into NEXA and is required for followers-only/private videos. Mux Basic does not support live streaming; Mux live requires Plus or Premium encoding, so the current LiveKit integration is a separate live service and its usage costs are not included in this comparison. Cloudflare Stream remains a possible later all-in-one video alternative; adding Cloudflare credentials alone does not activate it.

Official pricing (reviewed 2026-12-23):
- Mux: https://www.mux.com/pricing
- Mux detailed pricing: https://www.mux.com/docs/pricing/overview
- Cloudflare Stream: https://developers.cloudflare.com/stream/pricing/

### Mux setup

1. Create a Mux account at https://dashboard.mux.com/.
2. Create an API access token with video upload and asset read/write permissions.
3. Create a signing key in Mux. This is required because NEXA uses signed playback.
4. Configure the webhook endpoint as `https://<your-domain>/api/mux-webhook`.
5. Subscribe the webhook to:
   - `video.upload.asset_created`
   - `video.asset.ready`
   - `video.asset.errored`
   - `video.upload.errored`
6. Copy the webhook signing secret.
7. Add these server-only Vercel environment variables:
   - `MUX_TOKEN_ID`
   - `MUX_TOKEN_SECRET`
   - `MUX_WEBHOOK_SECRET`
   - `MUX_SIGNING_KEY_ID`
   - `MUX_SIGNING_PRIVATE_KEY`
   - `NEXA_PUBLIC_URL` (exact canonical production origin)
   - `NEXA_ALLOWED_ORIGINS` (comma-separated exact origins you authorize for direct uploads)
8. Add the variables to Preview first, test the complete upload/webhook/playback flow, then add them to Production and redeploy.

Keep the private signing key server-only. Preserve PEM newlines (or use literal `\\n` sequences; the server normalizes them).

When Mux is not configured, public videos can use the existing Supabase Storage fallback. Followers-only and private videos are intentionally rejected by the public-storage upload route; do not route restricted media into the public `media` bucket.

### Upload verification

- Upload a public test video and confirm its status changes from `processing` to `ready` after the signed webhook is verified.
- Confirm the API returns a signed Mux playback URL.
- Confirm playback works for a permitted user and that a non-follower cannot retrieve followers-only video data or comments.
- Confirm private video data/comments are available only to the owner.
- Confirm an invalid webhook signature is rejected.

## LiveKit setup

1. Create a LiveKit Cloud project at https://cloud.livekit.io/ (or use a compatible LiveKit server).
2. Copy the server URL, API key, and API secret from the credentials page.
3. Add these as server-only Vercel variables:
   - `LIVEKIT_URL` (normally `wss://...`)
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`
4. Never expose `LIVEKIT_API_SECRET` in browser code or a `VITE_*` variable.
5. Add the variables to Preview first and test host, viewer, invited guest, mute, remove, and room-close flows with real accounts and devices.
6. Add the variables to Production only after Preview testing succeeds.

NEXA mints short-lived participant tokens server-side. Viewer tokens are subscribe-only; hosts and the invited guest receive publish permission.

## Supabase security follow-up

- Existing public tables have RLS enabled; RLS being enabled does not by itself prove every policy is correct.
- Direct browser `INSERT/UPDATE/DELETE` privileges are revoked across the public data tables. Mutations now pass through the validated server API; profile insert/update grants are limited to non-privileged identity fields.
- The existing `media` bucket is public. Do not change it to private until profile images, posters, and all existing media delivery paths have been migrated to a tested signed-URL strategy.
- The Supabase Security Advisor still reports leaked-password protection disabled. Enable it in Supabase Auth → Security and Protection.

## Preview and release process

1. Keep feature work on `audit/nexa-platform-overhaul-20261223`.
2. Verify a fresh Vercel Preview deployment and inspect build logs.
3. Run lint, tests, TypeScript checks, and browser/device tests.
4. Merge only the reviewed branch to `main`.
5. Verify the Production deployment and core user journeys after release.

Do not promote this branch directly to Production until the complete test gate passes.


## Age eligibility and legal pages

- The default minimum age is 13. Set `NEXA_MINIMUM_AGE` to the applicable threshold for the countries where the service is offered; the server never accepts a value below 13.
- The age check is a self-declaration gate. The submitted date of birth is validated server-side and is not stored; only `profiles.age_verified_at` is retained. This is not identity or government-ID verification.
- The API middleware blocks authenticated access until the age check is completed, except for authentication, profile creation, and the age-check endpoint.
- Configure `VITE_NEXA_CONTACT_EMAIL` with the operator's real privacy/support contact address before publishing the Terms and Privacy pages.
- The legal pages are a product baseline and must be reviewed for the operator's jurisdiction and actual business practices before public launch.
