const V='YTmR6BLa5Mc';
export const VID=V;
const yt=q=>`https://img.youtube.com/vi/${V}/${q}.jpg`;
const pic=(s)=>`https://picsum.photos/seed/${s}/480/270`; // placeholder thumbnails
const mk=(p,titles,cat)=>titles.map((t,i)=>({id:p+i,title:t,cat,thumb:i%3===0?yt('hqdefault'):pic(p+i),dur:`${30+i*7} min`,progress:(i*23)%90+5,
 desc:`${t} — a ${cat.toLowerCase()} session from Charisword e-Church. Placeholder description and thumbnail.`,year:2026}));
export const rows=[
 {title:'Live & Prayer Groups',kind:'party',items:mk('pg',['Midnight Prayer Watch','Youth Fire Night','Intercessors Circle','Morning Glory','Couples Fellowship'],'Prayer Group')},
 {title:'Continue Watching',kind:'continue',items:mk('cw',['Walking by Faith','The Power of Grace','Defy Gravity: Rise Above','Kingdom Mindset','Living Word Series','Hope Restored'],'Sermon')},
 {title:'Worship Sessions',items:mk('ws',['Hallelujah Overflow','Spirit Lead Me','Altar of Praise','Glory Medley','Acoustic Worship','Choir Live'],'Worship')},
 {title:'Bible Study',items:mk('bs',['Romans Deep Dive','Psalms of David','Book of Acts','Sermon on the Mount','Genesis Origins','Revelation Unveiled'],'Bible Study')},
 {title:'Testimonies',items:mk('ts',['Healed & Whole','From Debt to Destiny','Prodigal Returns','Miracle Baby','Delivered'],'Testimony')},
];
export const friends=['Grace','Daniel','Esther','Samuel','Ruth','David','Joy','Peter'].map((n,i)=>({n,img:`https://i.pravatar.cc/80?img=${i+10}`,online:i%3!==2}));
