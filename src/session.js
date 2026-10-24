// Device session. Today all user data lives on this device, so signing out wipes it here.
// When Google accounts arrive, user data moves server-side and signOut() only ends the session
// (drop the token + local cache) — callers keep using signOut() unchanged.
import {resetProfile} from './profile.js';import {clearHistory} from './settings.js';import {clearList} from './mylist.js';
// Kept on purpose: cw-settings (incl. sound preference), cw-sound (sound unlock), PWA install state.
export const USER_KEYS=['cw-profile','cw-history','cw-mylist'];
export function signOut(){clearHistory();clearList();resetProfile({signedOut:true,name:'Guest',av:null,joined:false});
 try{window.__bannerTitle=undefined}catch(e){}}
export function signIn(){resetProfile({signedOut:false})}
