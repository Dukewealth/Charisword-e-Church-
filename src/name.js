// Display-name rules, shared by the client (src) and server (api/chatcore.js imports this file).
export const NAME_MIN=2,NAME_MAX=32;
const RESERVED=/admin|moderat|charisword ?bot|chariswordbot|\bmods?\b|\bstaff\b|\bofficial\b/i;
const BAD=/\b(f+u+c+k+\w*|sh+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|bastard|dick|pussy|cunt|nigg\w*|fag+\w*|whore|slut|retard\w*|damn)\b/i;
// Normalise: NFKC (folds full-width/compat lookalikes), drop control/zero-width/bidi chars, collapse spaces.
// eslint-disable-next-line no-control-regex
export function cleanName(s){return String(s??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').replace(/\s+/g,' ').trim()}
// Returns {ok,name} or {ok:false,error}.
export function checkName(raw){const name=cleanName(raw);
 if(name.length<NAME_MIN)return {ok:false,error:`Name must be at least ${NAME_MIN} characters`};
 if(name.length>NAME_MAX)return {ok:false,error:`Name must be ${NAME_MAX} characters or fewer`};
 if(!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’_-]*$/u.test(name))return {ok:false,error:'Use letters, numbers, spaces and . \' - _ only'};
 const CONF={'а':'a','е':'e','о':'o','р':'p','с':'c','х':'x','у':'y','і':'i','ј':'j','ѕ':'s','ԁ':'d','м':'m','т':'t','н':'h','к':'k','в':'b','α':'a','ο':'o','ι':'i','ν':'v','τ':'t','ε':'e','ρ':'p','κ':'k','μ':'m','ı':'i','ɑ':'a'};
 const flat=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/./gu,c=>CONF[c]||c).replace(/[0]/g,'o').replace(/[1!|]/g,'i').replace(/[3]/g,'e').replace(/[4@]/g,'a').replace(/[5$]/g,'s').replace(/[^\p{L}\p{N} ]/gu,'');
 if(RESERVED.test(flat)||RESERVED.test(flat.replace(/ /g,'')))return {ok:false,error:'That name is reserved — please choose another'};
 if(BAD.test(name)||BAD.test(flat))return {ok:false,error:'That name is not allowed'};
 return {ok:true,name}}
export const initials=n=>{const w=cleanName(n).split(' ').filter(Boolean);return ((w[0]?.[0]||'?')+(w.length>1?w[w.length-1][0]:'')).toUpperCase()};
