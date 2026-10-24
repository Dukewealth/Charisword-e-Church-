import './pwa.js';import './sound.js';import React,{lazy,Suspense} from 'react';import {createRoot} from 'react-dom/client';import App from './App.jsx';import './index.css';
const Admin=lazy(()=>import('./Admin.jsx'));const isAdmin=/^\/admin\/?$/.test(location.pathname);
createRoot(document.getElementById('root')).render(isAdmin?<Suspense fallback={null}><Admin/></Suspense>:<App/>);
