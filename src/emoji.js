// Reaction set shared by the server (validation) and the client (pickers). Keys are stored; emoji are display only.
export const REACTIONS=[['like','👍','Like'],['heart','❤️','Love'],['laugh','😂','Haha'],['wow','😮','Wow'],['sad','😢','Sad'],['pray','🙏','Praying'],['amen','🙌','Amen'],['fire','🔥','Fire']];
export const RKEYS=new Set(REACTIONS.map(r=>r[0]));
export const EDIT_MS=15*60e3;export const DEL_MS=60*60e3;
export const IMG_MAX=300*1024;
// v29: any single emoji can be a reaction ("u:<emoji>" keys; the 8 classic keys stay as they are).
const EMO_ONLY=/^[\p{Extended_Pictographic}\p{Emoji_Component}\p{Emoji_Presentation}]+$/u,EMO_ANY=/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
export const isEmoji=s=>{if(typeof s!=='string'||!s||s.length>32||!EMO_ONLY.test(s)||!EMO_ANY.test(s))return false;try{return [...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(s)].length===1}catch(e){return true}};
const BYE=Object.fromEntries(REACTIONS.flatMap(r=>[[r[1],r[0]],[r[1].replace(/\uFE0F/g,''),r[0]]]));
export const reactKey=e=>BYE[e]||(isEmoji(e)?'u:'+e:null);
export const validReact=k=>RKEYS.has(k)||(typeof k==='string'&&k.startsWith('u:')&&isEmoji(k.slice(2))&&!BYE[k.slice(2)]);
export const reactEmoji=k=>RKEYS.has(k)?REACTIONS.find(r=>r[0]===k)[1]:String(k).slice(2);
export const MAX_REACT_KINDS=24;
// v29: church sticker set (self-hosted SVGs in /stickers). Sent as the text token "[s:id]".
export const STICKERS=[['amen','Amen'],['hallelujah','Hallelujah'],['praying','Praying for you'],['bless','Bless you'],['godisgood','God is good'],['glory','Glory to God'],['thanks','Thank you Jesus'],['welcome','Welcome family']];
const SK=new Set(STICKERS.map(s=>s[0]));
export const stickerOf=t=>{const m=/^\[s:([a-z]+)\]$/.exec(String(t||'').trim());return m&&SK.has(m[1])?m[1]:null};
export const stickerText=id=>`[s:${id}]`;
export const stickerLabel=id=>(STICKERS.find(s=>s[0]===id)||[])[1]||'Sticker';
export const plainPreview=t=>{const s=stickerOf(t);return s?`✨ Sticker · ${stickerLabel(s)}`:t};
