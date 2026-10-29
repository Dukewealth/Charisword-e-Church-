# Charisword e-Church

Netflix-style streaming app for Charisword Gospel Ministry (YouTube channel `UCoQcQW74uDkO0wIcFspHG_g`).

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


## Identity (v19)
- No default member name or photo. Visitors are guests until they choose a display name in **Join the Brethren** (Brethren page) or Settings. Photo is optional; default is a neutral initials avatar.
- Name rules live in `src/name.js` (shared by client and `api/chatcore.js`): 2–32 chars, normalised, no `Admin`/`Moderator`/`Charisword Bot` lookalikes.
- Profile photos: `/api/avatar` (rewritten to `/api/chat?a=avatar`), WebP ≤150 KB, owned by a per-device key.
- Log out wipes the local identity (new uid).
- Navigation: Browse was removed; the logo opens the home dashboard. On mobile, Settings is opened from the header avatar.

## Brethren social v20
- **Join approval**: joining creates a *pending* request (`users.st='pending'`). Pending members read every channel but cannot post, react or DM; a "Waiting for approval" banner shows. Admin → *Join requests* approves/declines (declined can re-request after 1h). The bot welcome posts on approval. No per-post hold any more; bot moderation, mute and ban unchanged.
- **Direct messages** (`api/_dm.js`): approved members only; `dm:<a.b>:ids|m|v`, index `dmi:<uid>`, unread `dmu:<uid>`, blocks `blk:<uid>`. Only the two participants can read (server derives the conversation from the authenticated uid). Limits: 8 msgs/10s per user, 20/10s per IP, 15 new conversations/hour, 1000 chars, bad words/links/repeats rejected. Client polls (list 5s, open DM 1.5s).
- **Reports**: `reports` list (500 kept); admins see only the message the reporter attached, and only if it was written by the reported member.
- **Auth**: every POST carries the device key (`avk`); sha256 stored at `uk:<uid>`, first use claims (TOFU).
- **Presence**: `src/presence.js` heartbeats every 15s from any page (approved members only appear); powers the right rail, hero viewers, sidebar card and member list.

## Movies v21
`/api/movies` (rewritten to `/api/videos?a=movies`, logic in `api/_movies.js`) builds three rows from the YouTube Data API: Local (Mount Zion "ABATTOIR SERIES" playlist on Damilola Mike-Bamiloye's channel + "THE WINLOS MOVIES" playlist), Foreign (official free uploads: JESUS / Life of Jesus by Jesus Film Project, The Chosen S1), and Trailers (official trailers of paid films + JustWatch "Where to watch"). Every video is re-verified server-side: uploader channel must be in the allowlist, public and embeddable. Cached 6h in memory + CDN (s-maxage 21600). Plays in the standard player; works with My List and search.

## v22 — Fullscreen playback, Movies preview, Podcast
- Explicit Play requests true fullscreen from the gesture (landscape lock on touch devices; immersive full-viewport fallback on iOS). Esc/Back exits.
- Movies hero autoplays a muted-policy-compliant preview clip of the featured film.
- Podcast page (`/api/podcasts` → `api/videos?a=podcasts`) sourced from Telegram @cwaudiohub via a bot webhook (`/api/telegram-hook`). Audio/flyers are proxied from api.telegram.org only (`/api/podcasts/audio/:id`, `/api/podcasts/art/:id`), 2 MB range chunks; the token never reaches the browser.
- Env needed: `TELEGRAM_BOT_TOKEN` (bot must be an admin of @cwaudiohub) and `TELEGRAM_WEBHOOK_SECRET` (16+ chars). Then:
  `curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" -d url=https://charisword-echurch.vercel.app/api/telegram-hook -d secret_token=$TELEGRAM_WEBHOOK_SECRET -d 'allowed_updates=["channel_post","edited_channel_post"]'`
- Limits: Bot API can't read history (only new posts after setup) and can't serve files >20 MB (shown as "Open in Telegram"). Full backfill needs MTProto (TELEGRAM_API_ID/API_HASH).

## v23 — Podcast mirror in Cloudflare R2
- `scripts/podsync/sync.py` (Telethon, user session over MTProto): back-catalogue import plus incremental sync of @cwaudiohub. Any file size; flyer pairing matches `api/_podcasts.js`. Uploads `podcasts/<id>.<ext>` and `flyers/<id>.jpg` to R2 and writes `pod:eps` in KV. Resume point is `pod:sync`. Re-runs skip anything already in R2.
- `.github/workflows/podsync.yml` (mirror at `scripts/podsync/workflow/podsync.yml`): runs every 15 min plus manual dispatch (`channels`, `limit`, `dry_run`). If `TELEGRAM_SESSION` or `R2_BUCKET` secrets are missing, the job exits successfully with a notice (no sync).
- `scripts/podsync/session.py`: makes `TELEGRAM_SESSION`. The code comes from `TELEGRAM_CODE`, the file in `TELEGRAM_CODE_FILE`, or stdin. The session is written to a 0600 file and never printed.
- App: `/api/podcasts/src/:id` returns a 4-hour presigned R2 URL and the player streams it directly, with native Range. Flyers redirect to a presigned URL. The bucket stays private. The Telegram bot webhook remains as an optional fallback.
- Vercel env for the app: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Use a read-only R2 token.

## v24 — Always-fresh PWA, hidden features
- `src/update.js` checks for a new service worker and `/version.json` on load, on focus or visibility change, and every 3 minutes. When it finds one it shows "New update available · Refresh". The update auto-applies on the next in-app navigation, when the tab is hidden, or after 90 seconds idle. It never interrupts video or podcast playback.
- `public/sw-extra.js` (imported by the SW): when it activates, it pings open tabs. Tabs that don't answer are pre-v24 builds and get reloaded onto the new version. Stale non-Workbox caches are deleted. `public/registerSW.js` is kept for HTML cached by old builds.
- Headers: `index.html`, SPA routes, `sw.js`, `version.json` and the manifest are no-cache. `/assets/*` is immutable.
- `src/flags.js`: `FLAGS.myList` and `FLAGS.comingSoon` (both false). Set either to true to restore it. Hidden routes redirect to Home.

## v25 — Podcast Audio | Music
- Grow page toggle (persisted in localStorage `cw-pod-tab`): Audio = @cwaudiohub, Music = @cwmusiclibrary. Search covers both.
- Music: album-art cards, performer, queue with next/prev, shuffle, repeat (off/all/one), shared mini/full player, Media Session track controls.
- KV namespaces `pod:*` (audio) and `mus:*` (music); R2 prefixes `podcasts/`+`flyers/` and `music/`+`music-art/`.
- `scripts/podsync`: syncs all channels with per-channel resume; limit with `SYNC_CHANNELS=cwaudiohub,cwmusiclibrary` (workflow input `channels`).

## v26 — Movies cinema banner, Netflix overlay player, mobile nav
- **Movies hero** (`src/App.jsx`): cinema-height banner (`clamp` to ~68–88vh) with row carousels tucked under via negative margin. Displays the **main film title only** via `mainTitle()` (strips `|| studio` pipes, “Full Movie”, “(Official …)”, `[HD]`, etc.). White **Play** / **Info** buttons; Info opens a panel (description, channel, duration, JustWatch link). While the muted mid-clip preview runs, the title fades out after ~4.5s (hover/tap/Info brings it back). Poster thumb holds until playback starts (`object-position: 50% 32%` on mobile). Preview uses `Cover` with `anchorY={.36}`.
- **Overlay / fullscreen player** (`src/Landing.jsx` `Chrome`, `src/index.css`): slim **2px Charisword orange frame** around overlay playback (replaces the old thick padded rounded inset). Netflix-style chrome on `mode='overlay'`: top gradient bar (back, YouTube title, LIVE pill), bottom bar with **3px orange scrub**, play/pause, ±10s skip, mute, elapsed/total, fullscreen. Controls auto-hide after 2.5s idle (cursor hidden on desktop). Keyboard: `K` play/pause, ←/→ ±10s, `M` mute; double-click toggles fullscreen. Complements v22 `enterPlayback()` / `cw-immersive` (gesture fullscreen + iOS fallback unchanged).
- **Mobile bottom nav** (`Tabs` in `src/App.jsx`): tab order is **Live → Services → Brethren → Movies → Grow** (Brethren promoted ahead of Movies). **My List** stays out of the tab bar when more than five items would show (sidebar unchanged).

## v27 — Grow (was Podcast) + Library
- The former **Podcast** page is **Grow** in the sidebar, mobile tabs, home row and promo. Icon is a modern sprout (`ic.grow`) instead of the microphone.
- Third page toggle **Library**: searchable catalog of Audio + Music with All / Messages / Music filters and Continue listening. Tab choice still stored in `cw-pod-tab`.
- Old `cw-nav` detail `Podcast` still opens Grow.

## v27 — Grow (Audio | Music | Library)

- **Podcast is now Grow** (Lucide *Sprout* icon) in the sidebar, mobile nav, headings and search badges. Route `/grow` (`?tab=audio|music|library`); `/podcast` redirects to `/grow` (308 in `vercel.json` and client-side).
- **Library** = ministerial books from Telegram **@cwdigilibraryofficial** (public preview disabled, ~909 subscribers). Books are mirrored by `scripts/podsync` (3rd channel, KV `lib:*`, R2 `books/<id>.<pdf|epub>` + `book-covers/<id>.jpg`). Cover = photo posted next to the book (2 h pairing; a real photo replaces a generated cover), else page 1 rendered with PyMuPDF, else Telegram's thumbnail. Title/author/category from caption (`Title by Author`, `Author:`, `Category:`, `#Hashtag`), then filename (`Title - Author.pdf`), then embedded metadata. The Telegram webhook ignores the library channel.
- API: `/api/podcasts` now also returns `books` + `library_channel` (only books whose file is on R2); `/api/books/file/:id` → `{url,format}` (2 h presigned R2 URL, `no-store`); covers via `/api/podcasts/art/b<id>`.
- **Reader** (`src/Reader.jsx`, lazy chunk): PDF via self-hosted pdf.js legacy build (worker + `/pdfjs/{wasm,standard_fonts,cmaps}` copied at build, `isEvalSupported:false`, no annotation/scripting layer), EPUB via epub.js in iframes sandboxed `allow-same-origin` only (no scripts/popups). Page nav (buttons, ←/→, swipe, tap edges, slider), zoom 60–300 %, dark/light page, full screen, position saved locally (`cw-book-pos`), Continue reading row.
- CSP: `connect-src` + R2, `script-src 'wasm-unsafe-eval'` (pdf.js image decoders), `style-src/font-src blob:` and `frame-src 'self' blob:` (epub.js).
- **R2 CORS needed for the reader** (pdf.js/epub.js fetch the presigned URL cross-origin). Bucket → Settings → CORS:
  `[{"AllowedOrigins":["https://charisword-echurch.vercel.app"],"AllowedMethods":["GET","HEAD"],"AllowedHeaders":["Range"],"ExposeHeaders":["Accept-Ranges","Content-Range","Content-Length"],"MaxAgeSeconds":86400}]`

## v28 — Brethren free pass, WhatsApp-grade chat, Status, logo intro
- **Free pass:** joining Brethren is instant. Admin → Overview has a *Require approval* switch (default off); turning it off approves everyone pending. Mute/ban/moderation unchanged.
- **Chat (channels + DMs):** replies/quotes, reactions, edit (time-limited) and delete-for-everyone, typing indicators, DM read receipts (sent/delivered/seen), online / last seen, compressed photo messages (`/api/img/:id`, magic-byte checked, size-capped, served sandboxed + nosniff), YouTube previews via fixed oEmbed only (no arbitrary URL fetches → no SSRF), search, date separators, unread markers, jump-to-latest, swipe-to-reply, long-press menus, optimistic send with retry, new-chat picker, full-screen mobile conversations with back button. Voice notes not included.
- **Status:** 24h text (background + font) or photo stories, unseen/seen rings, full-screen viewer (tap, hold, swipe), reply into DM, viewers list, delete own; admins can remove from the Statuses tab. Rate-limited and size-capped.
- **Intro:** transparent cut-out logo with glow, blur-in, ring and light sweep (~2s, once per session, tap/Esc to skip, honours reduced motion; `?intro=0/1`).
- **Fix:** rate limiter used sliding expiry (INCR+EXPIRE on every hit) so busy keys never reset; now a fixed window. Per-IP limits raised for shared mobile IPs.

## v29 — Brethren messaging app: RMD, WhatsApp-grade chat, calls, voice notes, themes, emoji
- **Channels:** only `#welcome`, `#rmd` (RMD · Rhema Mini Devotional — "Daily Rhema Mini Devotional"), `#general`, `#announcements` are active. Prayer Request, Testimonies, Bible Studies and SuperGathering are hidden server-side (`api/_channels.js`, override with `CHAT_CHANNELS`); their stored messages are kept.
- **Mobile Brethren** (`src/BrethrenMobile.jsx`, `/brethren` route): own app shell (site top bar hidden) — header with logo, online pill, search, new chat, menu; Status strip; Chats / Channels / Calls tabs; pinned/muted/archived chats (swipe left or long-press; mute/archive are per device, max 3 pins); FAB; full-screen conversations with slide transitions and haptics; skeletons and empty states.
- **Chat UI:** WhatsApp-style bubbles, ticks, day separators, quotes, swipe-to-reply, reactions, edit/delete.
- **Voice notes** (hold mic to record, slide to cancel, tap to lock; Opus/AAC ≤ 1 MB, 5 min; stored in KV or R2 when configured).
- **Voice & video calls:** 1:1 WebRTC with KV signalling (`api/_call.js`), call log, ringing while the app is open (no push). For calls across strict NATs set one TURN option: `CF_TURN_KEY_ID`+`CF_TURN_API_TOKEN`, or `METERED_DOMAIN`+`METERED_API_KEY`, or `TURN_URLS`+`TURN_USERNAME`+`TURN_CREDENTIAL` (STUN-only otherwise).
- **Brethren themes** (`src/brtheme.js`, scoped `.br-theme`): Midnight (default navy, coral→amber outgoing bubbles, slate incoming, teal presence, violet channels), Sunset, Ocean, Classic (original orange/black). Picker: mobile menu → Chat theme, desktop palette button. Rest of the app keeps orange on black.
- **Emoji:** full picker (`emoji-picker-element`, lazy-loaded; data self-hosted at `/emoji/data.json`, no CDN) with categories, search, recents and skin tones — in the composer (bottom panel on mobile), for reactions ("+" in the message menu, any single emoji, server-validated, ≤ 24 kinds per message) and in status replies. Church sticker set in `/stickers` (sent as `[s:id]`).
- **Launch:** only the logo intro shows — black manifest background/theme, black iOS startup images, inline `#boot` matching the intro's first frame. (Android still shows its OS icon splash briefly, now on black.)
- Nav (mobile): Live · Services · Grow · Brethren · Movies.

## v30 — Brethren redesigned in the iOS / WhatsApp-for-iOS style
- **Look:** SF Pro font stack, large titles that collapse into a blurred nav bar, inset grouped lists with hairlines, iOS search field and filter chips (All · Unread · Pinned · Direct), WhatsApp iOS tab bar (Updates · Calls · Channels · Chats · Settings). The site's global mobile nav is hidden inside Brethren; Settings links back to Home, Live service, Services, Grow, Movies and app Settings.
- **Light / dark:** Appearance = Automatic (follows the phone via `prefers-color-scheme`), Dark or Light (`src/brtheme.js`, `cw-br-appear`). Old themes are now **wallpapers** (WhatsApp default doodle, Midnight, Sunset, Ocean, Classic, Solid — `cw-br-wall`; old `cw-br-theme` values are migrated).
- **Chat:** green outgoing / grey-white incoming bubbles with a tail only on the last bubble of a run, tight grouping, time and blue ticks inside the bubble, sticky date pills. DMs show the name/avatar only in the header; channels show the sender name only on the first message of a run, no avatars inside the list.
- **Composer:** `+` (iOS action sheet: Camera, Photo Library, Sticker, Emoji), rounded field with sticker button, camera and mic; send arrow replaces them while typing.
- **Menus:** long-press = blurred iOS context menu (chat preview + Pin/Mute/Archive/…; for messages a reaction bar with 6 reactions + more). Swipe actions in iOS colours (Pin orange, Mute grey, Archive blue), spring animations, reduced-motion respected.
- **Calls:** iOS-style call screens (blurred backdrop, 64 px round buttons with captions, red/green).
- **Fix:** the Calls log now shows the other person's name (server returns `peer:{uid,name,av}`, old entries are normalised on read), and calling back from the log works.
