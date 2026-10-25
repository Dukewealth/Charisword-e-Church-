// Legacy entry point referenced by HTML cached before v24. Registers the current service worker.
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});
