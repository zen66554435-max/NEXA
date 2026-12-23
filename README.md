# NEXA — منك تبدأ الحكاية

NEXA is an independent premium social platform for Arabic-speaking communities in Syria and worldwide.

## Product surfaces
- iOS and Android mobile app (Expo / React Native)
- Web-based administration console (planned)
- Short-form video, photo and text posts, messaging, live rooms, discovery and creator tools

## Current foundation
This repository is being bootstrapped as a production-oriented monorepo. The first milestone focuses on the mobile app shell, design system, typed navigation, and secure backend integration boundaries.

## Development
Requirements: Node.js 20+, npm.

```bash
npm install
npx expo start
```

Copy `.env.example` to `.env` and configure the public Supabase URL and anon key before enabling backend features. Never place service-role keys or other server secrets in the client app.

## Status
Early foundation. Live streaming, payments, recommendations, moderation workflows, and production deployment are not yet implemented. Do not treat demo UI as a functioning backend.
