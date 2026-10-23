# Charisword e-Church

Netflix-style streaming app for Charisword Gospel Ministry (YouTube channel `UCoQcQW74uDkO0wIcFspHG_g`).

## Stack
- React 18 + Vite 5 + Tailwind CSS 3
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
```bash
npx vercel --prod --token "$VERCEL_TOKEN"
```

## Environment variables
- `YOUTUBE_API_KEY` — YouTube Data API v3 key (set in Vercel project env; never exposed to the client)
- `VERCEL_TOKEN` — only for CLI deploys
