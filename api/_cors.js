// Restrict API routes to our own origin (plus local dev/preview).
const OK=/^https:\/\/charisword-echurch(-[\w-]+)?\.vercel\.app$|^http:\/\/localhost:\d+$/;
export function cors(req,res){const o=req.headers.origin;res.setHeader('Vary','Origin');
 if(o&&OK.test(o)){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','content-type')}
 if(req.method==='OPTIONS'){res.status(o&&OK.test(o)?204:403).end();return false}
 if(o&&!OK.test(o)){res.status(403).json({error:'origin not allowed'});return false}
 return true}
