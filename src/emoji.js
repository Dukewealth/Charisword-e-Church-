// Reaction set shared by the server (validation) and the client (pickers). Keys are stored; emoji are display only.
export const REACTIONS=[['like','👍','Like'],['heart','❤️','Love'],['laugh','😂','Haha'],['wow','😮','Wow'],['sad','😢','Sad'],['pray','🙏','Praying'],['amen','🙌','Amen'],['fire','🔥','Fire']];
export const RKEYS=new Set(REACTIONS.map(r=>r[0]));
export const EDIT_MS=15*60e3;export const DEL_MS=60*60e3;
export const IMG_MAX=300*1024;
