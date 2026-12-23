# NEXA integrations and deployment setup

## Existing services

NEXA already uses Supabase for Auth, Postgres, Storage, and its API. Keep the current Supabase project; do not create a replacement project.

### Environment variables

Set these in Vercel for Preview and Production as appropriate:

| Variable | Scope | Source |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser | Supabase Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser | Supabase API Keys → publishable key (legacy anon key is accepted) |
| `SUPABASE_URL` | Server | Same project URL |
| `SUPABASE_ANON_KEY` | Server | Same publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase API Keys → secret/service_role key |

Never prefix a secret/service-role key with `VITE_`, never place it in browser code, and never commit actual values.

## Video provider decision

Reviewed the official public pricing pages on 2026-12-23.

| Provider | Storage | Delivery | Other details |
|---|---:|---:|---|
| Cloudflare Stream | $5 per 1,000 stored video minutes/month | $1 per 1,000 delivered minutes | Ingress and encoding included; no separate bandwidth/egress charge. |
| Mux Basic (up to 720p) | Starts at $0.0024 per stored minute/month | First 100,000 delivery minutes/month free, then starts at $0.0008/min | Free tier includes up to 10 stored videos; pay-as-you-go has a $20 monthly usage credit. |

**Recommended initial provider: Mux Basic.** For a new community with uncertain traffic, the free 10-video allowance and 100,000 monthly delivery minutes make it a lower-risk pilot. At published entry rates, Mux storage and delivery are also lower than Cloudflare Stream's listed per-minute rates. Cloudflare Stream remains a good alternative when one simple bill and the existing Cloudflare ecosystem are more important than the free pilot allowance.

The current upload path remains Supabase Storage until the Mux account, webhook signing secret, and playback policy are configured and tested. Do not migrate or delete existing media as part of a provider switch.

### Mux setup

1. Create a Mux account at https://dashboard.mux.com/.
2. Create an API token with the minimum permissions needed for direct uploads, assets, and webhooks.
3. Add server-only Vercel variables:
   - `MUX_TOKEN_ID`
   - `MUX_TOKEN_SECRET`
   - `MUX_WEBHOOK_SECRET`
4. Configure the Mux webhook to point to `https://nexa-geneaj.vercel.app/api/mux-webhook` and subscribe to `video.upload.asset_created`, `video.asset.ready`, `video.asset.errored`, and `video.upload.errored`.
5. Set `NEXA_PUBLIC_URL` and (if using a preview origin) `NEXA_ALLOWED_ORIGINS` to the exact site origins that may request direct uploads.
6. Test upload, processing, signed playback, poster access, and webhook signature verification on a Preview deployment before switching any production upload traffic.

## LiveKit setup

1. Create a LiveKit Cloud project at https://cloud.livekit.io/.
2. Copy the server URL, API key, and API secret from the project's credentials page.
3. Add the following as server-only Vercel environment variables:
   - `LIVEKIT_URL`
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`
4. Never send `LIVEKIT_API_SECRET` to the browser. The server must mint short-lived participant tokens with explicit room grants.
5. Configure allowed origins and test host, viewer, guest, mute, remove, and room-close flows on Preview.

The LiveKit Build plan includes 5,000 WebRTC participant minutes/month, up to 100 concurrent participants, and 50 GB downstream transfer. Build allowances are hard caps; when a quota is exhausted, new requests can fail until the monthly reset. Paid plans have larger included allowances and usage-based billing; verify the current pricing page before opening public broadcasts.

## Supabase security follow-up

- All 12 existing public tables currently have RLS enabled.
- A migration now restricts direct authenticated updates to `videos.caption/hashtags/visibility/lang` and `comments.body`.
- The existing `media` bucket is public. Do not change it to private until all public media, profile images, and private-video delivery paths have been migrated to a tested signed-URL strategy.
- Enable leaked-password protection in Supabase Auth → Security and Protection after reviewing the current Auth configuration.

## Preview and release process

1. Push feature work to `audit/nexa-platform-overhaul-20261223`.
2. Verify the Vercel Preview deployment, build logs, and API behavior.
3. Run lint, type-check, and browser tests before merge.
4. Merge only the reviewed branch to `main`.
5. Verify the new Production deployment and key user journeys after release.

Do not promote this branch directly to Production until the complete test gate passes.
