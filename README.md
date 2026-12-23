# NEXA — منك تبدأ الحكاية

Premium social experience for Syria and Syrians worldwide.

## Current foundation
- Expo / React Native application shell for Android, iOS and web preview.
- Arabic-first RTL interface and premium dark design system.
- Home feed presentation, stories, regional discovery, create, inbox and profile screens.
- Initial Supabase schema for profiles, posts and follows with row-level security.
- Public client environment template only; no privileged credentials.

## Run locally
Requirements: Node.js 20+.
1. Install dependencies with npm install.
2. Copy .env.example to .env.
3. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY from your Supabase project.
4. Run npx expo start.

## Not yet production-enabled
Authentication UI and provider setup, real media upload/transcoding, persistent feed, realtime messaging, live streaming, recommendation ranking, payments/gifts, moderation console, push notifications, and production infrastructure remain future milestones. Feed and inbox sample content is explicitly demo content.

Never place service-role keys, database passwords, signing secrets or private API tokens in the mobile app or repository. Apply database migrations only after reviewing them in your Supabase project.


## Web preview deployment
Cloudflare Pages project: nexa-social. The connected production branch is develop; every push is configured to trigger a deployment.


Cloudflare Pages is configured to build the Expo web export from the develop branch into dist. The web directory is a standalone visual reference and is not the production application bundle.
