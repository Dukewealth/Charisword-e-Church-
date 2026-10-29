// Brethren channel configuration (v29). This is the ONE place to change channels.
// • ACTIVE channels appear in the app, in this order. Override without a code change by setting the
//   Vercel env var CHAT_CHANNELS, e.g. "welcome,general,announcements,rmd" (ids: a-z, 0-9, dashes).
// • Any channel in KNOWN that is not active is ARCHIVED: hidden from the app and closed for posting,
//   but its history stays in KV untouched (keys c:<id>:ids, c:<id>:m, c:<id>:v, pin:<id>) — nothing is deleted.
// • READONLY channels only accept admin posts (Admin → Announce).
export const KNOWN={
 welcome:'Welcome new brethren',
 rmd:'Daily Rhema Mini Devotional',
 general:'Fellowship & conversation',
 announcements:'Official updates (read-only)',
 // Archived in v29 (data kept):
 'prayer-requests':'Share needs, we stand with you',
 testimonies:'Tell what God has done',
 'bible-study':'Study the Word together',
 'sunday-supergathering':'Sunday SuperGathering fellowship',
};
export const DEFAULT_ACTIVE=['welcome','rmd','general','announcements'];
// Optional display names (shown instead of #id in the app).
export const NAMES={rmd:'RMD · Rhema Mini Devotional'};
export const DESC_OVERRIDE=()=>{try{return JSON.parse(process.env.CHAT_CHANNEL_DESC||'{}')||{}}catch(e){return {}}}; // optional {"rmd":"…"}
const CHID=/^[a-z0-9][a-z0-9-]{1,29}$/;
export function activeIds(){const env=String(process.env.CHAT_CHANNELS||'').split(',').map(s=>s.trim().toLowerCase()).filter(s=>CHID.test(s));const ids=env.length?env:DEFAULT_ACTIVE;return [...new Set(ids)].slice(0,12)}
export const READONLY=new Set(['announcements']);
export function channels(){const d=DESC_OVERRIDE();return activeIds().map(id=>[id,String(d[id]||KNOWN[id]||'').slice(0,80),...(NAMES[id]?[NAMES[id]]:[])])}
export const archived=()=>{const a=new Set(activeIds());return Object.keys(KNOWN).filter(k=>!a.has(k))};
