# Charisword e-Church

A Netflix-style streaming and community app for Charisword Gospel Ministry (YouTube channel `UCoQcQW74uDkO0wIcFspHG_g`), built as an installable PWA.

**Live:** https://charisword-echurch.vercel.app · **Version:** 1.25.0

## Features
- **Live and services:** live streams and service videos from the ministry's YouTube channel, played in a custom fullscreen player with Like, Dislike, Comments, and Share.
- **Live chat:** in-app live chat. Members can optionally connect YouTube to post their live-chat messages to YouTube as well.
- **Movies:** rows built from allow-listed YouTube uploads, re-checked on the server before they are shown.
- **Grow:** audio podcasts and music mirrored from Telegram to Cloudflare R2, plus a Library of PDF and EPUB books with an in-app reader.
- **Brethren:** a community messaging area with channels, direct messages, reactions, voice notes, 1:1 voice and video calls, 24-hour Status posts, chat themes, and admin moderation.
- **App experience:** offline-capable app shell, automatic update prompts, and an admin dashboard.

## Stack
- React 18 + Vite 8 + Tailwind CSS 3
- ESLint 9 (flat config: `eslint.config.js`)
- YouTube IFrame Player API (landing curtain frame, live/video frame, hero)
- Vercel serverless functions in `api/` (`/api/channel`, `/api/live`, `/api/search`, `/api/videos`) using the YouTube Data API (key server-side only)
- PWA via `vite-plugin-pwa` (app-shell cache, `/api/live` never cached)

## Run locally
```bash
npm install
YOUTUBE_API_KEY=... npm run dev      # dev server; /api/* served by Vite middleware
npm run build && npx vite preview    # production build preview
```
Test params: `?intro=1` forces the intro video, `?forceLive=<videoId>&title=...` simulates a live stream.

## Deploy
**Production** (`charisword-echurch.vercel.app`) does not update from Git alone until Vercel is linked or CI deploy runs.

1. **GitHub Actions (recommended):** add secret **`VERCEL_DEPLOY_HOOK`** (Vercel → Project → **Settings → Git → Deploy Hooks** → create hook for **Production**), *or* `VERCEL_TOKEN` + `VERCEL_ORG_ID` + `VERCEL_PROJECT_ID`. Every push to `main` runs `.github/workflows/vercel-production.yml`.
2. **CLI:**
```bash
npx vercel --prod --token "$VERCEL_TOKEN"
```
3. **Dashboard:** Vercel → project → **Deployments** → **Redeploy** the latest `main` commit (or connect the GitHub repo with Production Branch = `main`).

After a new deploy, installed PWAs may need **New update available · Refresh** or a full close/reopen; a normal browser refresh is enough if you are not using the installed app.

## Environment variables
- `YOUTUBE_API_KEY` — YouTube Data API v3 key (set in Vercel project env; never exposed to the client)
- `VERCEL_TOKEN` — only for CLI deploys

## Changelog
Version-by-version notes (v19 to v35) are in [docs/CHANGELOG.md](docs/CHANGELOG.md).
