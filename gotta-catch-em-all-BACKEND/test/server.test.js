'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp, DEFAULT_STATE } = require('../src/server');
const { Game } = require('../src/game');

let server;
let baseUrl;
let tmpDir;
let saveFile;

before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcea-'));
    saveFile = path.join(tmpDir, 'nested', 'save.json');
    const game = new Game({ grassTimeoutMs: 50, captureTickMs: 5, random: () => 0 });
    server = createApp({ saveFile, game }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
});

const post = (url, body) => fetch(`${baseUrl}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
});

test('GET /initial_info returns a fresh game when there is no save file', async () => {
    const res = await fetch(`${baseUrl}/initial_info`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), DEFAULT_STATE);
});

test('POST /save persists the game and /initial_info returns it', async () => {
    const state = { x: 7, y: 3, direction: 'north', pokedex: { 16: true, 19: false } };
    assert.equal((await post('/save', state)).status, 200);
    const res = await fetch(`${baseUrl}/initial_info`);
    assert.deepEqual(await res.json(), state);
});

test('POST /save rejects malformed state', async () => {
    for (const bad of [{}, { x: -1, y: 0, direction: 'south', pokedex: {} },
        { x: 1, y: 1, direction: 'up', pokedex: {} }, { x: 1, y: 1, direction: 'south', pokedex: [] }]) {
        assert.equal((await post('/save', bad)).status, 400, JSON.stringify(bad));
    }
});

test('GET /enter_grass answers 400 (encounter) when the player stays in the grass', async () => {
    assert.equal((await fetch(`${baseUrl}/enter_grass`)).status, 400);
});

test('GET /enter_grass answers 200 when the player leaves the grass first', async () => {
    const pending = fetch(`${baseUrl}/enter_grass`);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal((await fetch(`${baseUrl}/leave_grass`)).status, 200);
    assert.equal((await pending).status, 200);
});

test('GET /capture answers 200 when every tick succeeds', async () => {
    assert.equal((await fetch(`${baseUrl}/capture`)).status, 200);
});

test('GET /my_status_code_is_unknown answers 201', async () => {
    assert.equal((await fetch(`${baseUrl}/my_status_code_is_unknown`)).status, 201);
});
