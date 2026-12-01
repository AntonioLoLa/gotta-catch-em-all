'use strict';

const path = require('path');
const { createApp } = require('./src/server');

const port = Number(process.env.PORT) || 8081;
const saveFile = process.env.SAVE_FILE || path.join(__dirname, 'data', 'save.json');
const publicDir = path.join(__dirname, 'public');

createApp({ saveFile, publicDir }).listen(port, () => {
    console.log(`Gotta Catch 'Em All running on http://localhost:${port}`);
});
