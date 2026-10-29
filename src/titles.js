// Short display titles: keep the film's main name plus season/episode/part numbers; drop "|| LATEST ... MOVIE || STUDIO", "(Official ...)", "- Full Movie".
const NUM=/^(?:season|episode|ep\.?|part|pt\.?|chapter|vol\.?|volume)\s*\d+\b/i;
const TAIL=/\s+[-–—:]\s*(?:(?:official|full|latest|new|complete|nigerian?|christian|african|nollywood|english|movie|film|trailer)\b[\s\w]*)$/i;
export function mainTitle(t){const raw=String(t||'');const seg=raw.split(/\s*(?:\|\||\||•|·)\s*/).filter(Boolean);if(!seg.length)return raw;
 const clean=x=>x.replace(/\s*[([](?:official|full|hd|4k|new|latest)[^)\]]*[)\]]/gi,'').replace(TAIL,'').trim();
 let head=clean(seg[0]);const nums=seg.slice(1).map(clean).filter(x=>NUM.test(x)).map(x=>x.match(NUM)[0]);
 const out=[head,...nums.filter(n=>!head.toLowerCase().includes(n.toLowerCase()))].filter(Boolean).join(' · ');return out||raw}
