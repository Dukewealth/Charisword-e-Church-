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

## v32 (1.21.0) (chat layout superseded by v33) — Live player, live chat, viewer count, quality

- **Player:** the live stream opens in the same immersive player as Movies (slim 2px orange frame, controls auto-hide after 2.5 s, fullscreen on play, landscape lock on phones).
- **Live chat** (`src/LiveChat.jsx`, room `live-<videoId>` in the app's own KV chat — same sanitising and rate limits as Brethren, text + emoji only, rooms expire after 7 days). It never covers the video: below the player in phone portrait, a side panel on desktop/landscape, and an optional translucent overlay (toggle in the chat header) that can be hidden; a chat button in the player brings it back. Quick reactions 🙏🔥❤️🙌👏😭 float up for everyone. Sending needs a joined Brethren member and is refused by the server unless that video is live right now (`403 closed`). YouTube's own chat is not embedded.
- **Viewers:** "N watching" from YouTube `liveStreamingDetails.concurrentViewers`, polled from `/api/live` every 45 s while visible (server cache 60 s + CDN 60 s, no extra quota).
- **Quality:** the player asks for `hd1080` (or the Settings choice) via `vq` + `setPlaybackQuality`; YouTube treats these as hints and mostly picks quality from the player's size and the connection (adaptive streaming kept). **Data Saver** (Settings → Playback, default off) lays the player out at ≤ 854 px and scales it up, which caps Live and Movies at about 480p.

## v33 (1.22.0) — Live chat that gets out of the way + clean Android launch

- **Live chat** (`src/LiveChat.jsx`): the video always keeps the full frame. A glass chat button (bottom-right, Lucide icon, unread badge, pulse on new messages) opens a floating glass panel with recent messages, quick reactions and the composer; it auto-hides after ~6 s idle (never while typing; Esc hides). While hidden, other people's messages rise as ephemeral bubbles (avatar, name, text) at the bottom-left above the controls — max 3, each fades after ~5 s; emoji-only messages float up beside the button. Everything lifts above the player controls while they show and drops down when they auto-hide. Reduced motion respected. Same on phone portrait/landscape, tablet and desktop.
- Typing in the chat no longer triggers player shortcuts (space = play/pause, k, m, Backspace = close).
- **Android launch screen:** manifest icons are now one full-bleed black set (`/pwa/cw-v2-*.png`, 48–512, `any` + `maskable`, logo inside the safe zone), background/theme `#000000`, so Chrome's generated splash and Android's adaptive/launcher icon have no white box. Installed apps pick it up when Chrome refreshes the WebAPK (automatic, usually within a few days; reinstall to see it at once). iOS startup images were already plain black.

## v31.3 — live status without API quota
- `/api/live` reads the channel's /live page first (quota-free: current video ID, `isLive`, "N watching now"); the Data API (2 units, no search.list) is only a fallback; the last confirmed live video is kept in KV for 6 h and shown while it can't be re-verified (unless the page shows it ended). Result shared via KV for 150 s + CDN `s-maxage=120`.

## v31b — Brethren nav badge
- Brethren icon aligned with the other nav items (collapsed sidebar too); unread count is a pill anchored at the icon's top-right (99+ cap, ring matching the bar, pop animation, dot when the sidebar is collapsed, aria label "Brethren, N unread messages"); same on tablet rail and mobile tab bar.

## v31 (1.20.0) — Brethren polish

A refinement of the v29 Midnight design (not a redesign): same tabs (Chats | Channels | Calls), same navigation and features.

- **DMs:** the contact's name and avatar appear only in the header; the large profile block is replaced by a slim privacy note, and bubbles carry no avatars or names.
- **Channels:** the sender's name shows once, on the first message of a run; avatars removed from the message list.
- **Bubbles:** grouped runs with tight spacing (break on sender change, a 5-minute gap, or a date separator) and a single tail on the last bubble; time and ticks inside the bubble; sticky date pills.
- **Composer:** one calm pill on a solid bar, soft warm focus glow (the always-on orange outline is gone), 16px text on phones, and the input now re-fits its height after the buttons change.
- **Lists:** roomier chat rows, clearer type hierarchy, brighter muted text for contrast, refined unread badges, better empty states ("No results" for search, "Start a call" on the empty Calls tab), and gentle tab transitions that respect reduced motion.

## v30.1 (1.19.1) — iOS redesign rolled back
- The v30 iOS / WhatsApp-for-iOS redesign of Brethren was reverted; Brethren looks and works exactly as in v29.
- Kept: the Calls-log fix (`api/_call.js` returns `peer:{uid,name,av}`, old entries normalised on read) so the Calls list shows names and call-back works.

## v33.1 (1.22.1) — Cinema Stream mode + locked player
- **Cinema mode** for Live and Movies: the whole 16:9 picture is always visible (contain — no zoom, no crop, broadcast logos in every corner stay on screen), centred on a black surround with letterbox bars only where the screen ratio differs, and a slim 2px orange frame hugging the exact video edges. Controls overlay and auto-hide. (Replaces the old 1.18× overscale/cover crop.)
- **Sharp HD**: the iframe is sized natively to the exact frame (whole pixels) with no transform, filter or opacity layer on it or any ancestor — the v33 1920px scale-down trick is removed (downscaling via CSS transform softened the picture). `vq=hd1080` + `setPlaybackQuality('hd1080')` on ready / PLAYING / fullscreen change stay. Data Saver still caps.
- **YouTube live chat in the app** (`api/_ytchat.js`, `/api/chat?a=yt&ch=live-<id>`): read-only YouTube comments merged into the live chat and bubbles with a YouTube badge. One shared server fetch of youtube.com/live_chat every ~12 s (KV + memory cache, NX lock) — 0 API quota. Fallback only if that fails: Data API liveChatMessages.list ≤ every 20 s (~5 units → ≤ 900 units/h, + 1 unit once for activeLiveChatId), capped by a daily budget (`YT_CHAT_BUDGET`, default 2000 units) and paused while the quota flag is set. Posting to YouTube is not supported (needs OAuth).
- **Brethren uses the full height**: the site top bar (search, bell, chat, profile) is gone on /brethren at every width; your avatar in the Brethren header opens Settings, the sidebar still navigates.
- **Locked screen** while the player is open (`src/scrolllock.js`): body scroll lock, `overscroll-behavior:none` (no pull-to-refresh), `touch-action:none` on the player, non-passive touchmove/wheel guard. Swipes and wheel no longer close the player — only the back/close button, system back, Esc, or exit-fullscreen. The live chat list (`[data-scroll]`) still scrolls on its own.

## v35 (1.25.0) — FINAL fullscreen (Live + Movies)
- **Screen-edge hairline frame**: in landscape/desktop fullscreen the orange frame is a 1.5px (2px on 1x screens) orange gradient hairline with a soft glow around the WHOLE screen, rounded corners (20px touch, 14px desktop). The picture is the largest 16:9 contain box inside it, so both broadcast logos are always fully visible; near-16:9 screens fill edge to edge, 16:10 tablets get thin bands top/bottom, wide phones thin bands at the sides.
- **Back** is a glass circle in the top-left corner; **LIVE + viewer count** is a separate glass pill in the top-right corner. Both auto-hide with the controls (2.5s), leaving the logos clear.
- **Action rail**: Like / Dislike / Comments / Share are a compact vertical glass rail at the right edge (icons in glass circles with counts/labels, staggered entrance), above the control bar and never in the top 24% of the picture. Live: the chat button sits at the bottom of the same column. The rail drops labels on very short screens.
- **Netflix-style chrome**: the title sits top-centre between the two logo zones, the bottom bar has a soft gradient scrim, and everything appears on tap or mouse move and fades after 2.5s while playing.
- **No half-size state**: the player opens at its final full size from the first frame (quick fade, no curtain slide or scale-up), keeps the existing true-fullscreen and landscape lock on touch devices, and closes with a quick fade.
- Portrait is unchanged (frame on the picture edge, chrome in the letterbox band). Its entrance is now a fade too.
- Tests: `v35.mjs` (1024x640, 844x390, 1440x900, 1920x1080, iPhone portrait); `cine.mjs` corner-logo checks.

## v34.2 (1.24.0) — Phase 2: app-wide polish (Home, Services, Movies, Grow, My List, Settings, Admin)
- Type scale: section headings 16/17px with tight tracking (15px in Grow/Library), type floor (no text under 10px) across App, Grow/Podcast, Library, Settings and Admin; low-contrast greys lifted (/30–/40 → /50–/55).
- Tasteful glass: frosted search pill with an orange focus ring, real glass mobile tab bar (content shows through), glass service tiles (the featured one gets an orange edge instead of a blurry scale), glass Settings cards and Admin stat tiles (orange top accent, 30px tabular numbers), Admin nav active state with orange edge.
- Motion: soft page-entrance rise on every page (no residual transform), spring lift on service tiles and video cards, gentle thumbnail zoom; reduced-motion and cw-lite fallbacks.
- Fix: Services tiles no longer clip their title/episode line on phones (min-height instead of a fixed 84px).
- Fullscreen frame (v34.1) untouched.

## v34.1 (1.23.1) — Sleek fullscreen frame, homepage CLS fix, Brethren Phase 1 polish
- Fullscreen Live/Movies: the picture is always the LARGEST contain (16:9, no crop) box, centred on black, with the slim 2px orange outline sitting exactly on its edges (v26/v32 look). No more shrinking the picture or reserving gutters for controls.
- Landscape/desktop: back + LIVE + watching are a compact glass chip cluster at the picture's top-centre (corner logos stay clear), title moves into the bottom bar; the bottom bar and action row hug the picture; everything auto-hides after 2.5s. Portrait keeps the top row in the natural letterbox band. Smooth enter animation (scale/fade, transform cleared afterwards so video stays sharp), reduced-motion and cw-lite fallbacks.
- Homepage: the hero no longer remounts when the live stream falls back to the latest video (stable FrameBoundary/Landing key) — fixes the large layout shift.
- Brethren Phase 1: type floor (no text under 10px), presence pill, larger search/filter chips with gradient active state, inset rounded chat rows with orange active edge, frosted conversation header, floating glass composer with focus ring (no rectangle outline), softer bubble depth + rise-in for new messages, glass members panel.

## v34 (1.23.0) — Logo-safe fullscreen, YouTube-style actions, Connect YouTube, QA pass
- **Logo-safe fullscreen (Live + Movies)**: the full 16:9 picture (contain, never cropped/zoomed) inside the 2px orange frame, and the player chrome never sits over the broadcast's top-left/top-right logos. `Cover safe={T:52,G:56}` picks a layout per screen: **top** (back/title/LIVE in the letterbox band above the picture), **side** (phone landscape: back button in the left gutter, LIVE in the right gutter, title + viewers move to the bottom bar; safe-area/notch aware), or, on exact-16:9 screens, the picture shrinks just enough to open a 52px band. The chat panel, bubbles and reaction floats are capped below the top 24% of the picture; the "Tap for sound" pill moved to bottom-centre. Test: `cwtest/cine.mjs` samples both corner zones with `elementFromPoint` at phone landscape/portrait, tablet landscape/portrait, 1440×900 and 1920×1080 (incl. browser fullscreen and chat open). YouTube's own embed title (shown briefly at start/pause) is outside app control.
- **Action row** (`src/ActionRow.jsx`): Like (count) / Dislike (no public count) segmented pill, Comment (opens live chat when live, otherwise the comments sheet), Share (Web Share, copy-link fallback). Filled icons when active, spring pop, optimistic with rollback. Votes in KV (`vr:<vid>` hash, `vc:<vid>` counts) — one per member/device (device-key bound), rate-limited. Comments: `cm:<vid>:l` app threads, sanitized, 500 chars, no outside links, own-comment delete. Deep link `/?watch=<id>`.
- **Connect YouTube** (optional): live-chat messages can also be posted to YouTube as the member (`liveChatMessages.insert`, scope `youtube.force-ssl`). Refresh tokens AES-256-GCM sealed server-side in KV, never sent to the client; Disconnect revokes. Quota-aware (50 units/insert, daily budget `YT_INSERT_BUDGET`, 1h back-off on quota errors) — message stays in-app with a subtle note. Hidden unless `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` are set. Redirect URI: `https://charisword-echurch.vercel.app/api/yt/callback` (override `YT_REDIRECT_URI`; optional `YT_TOKEN_KEY`).
- **QA fixes**: Brethren code-split (main JS 469→364 KB), responsive YouTube thumbnails (srcset), alt text, legible type floor (≥10px, muted text ≥60% white), contrast of initials avatars, 36px tap targets, global orange `:focus-visible`, offline/online pill, `/api/feed` 308→`/api/videos`, `/api/videos` channel fallback without leaking errors, `cw-lite` solid fallbacks for glass on low-memory/Save-Data devices, shared design tokens (`--t-*`, `--s-*`, `--r-*`, motion) and reduced-motion.
