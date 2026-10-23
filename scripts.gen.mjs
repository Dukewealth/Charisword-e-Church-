import {fetchVideos} from './api/feed.js';import fs from 'fs';
fs.writeFileSync('src/channelVideos.json',JSON.stringify(await fetchVideos(),null,1));
