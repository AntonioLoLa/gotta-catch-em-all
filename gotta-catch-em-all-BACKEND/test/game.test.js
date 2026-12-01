'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../src/game');

const FAST = { grassTimeoutMs: 40, captureTickMs: 10 };

test('enterGrass rejects after the timeout (wild encounter)', async () => {
    const game = new Game(FAST);
    const start = Date.now();
    await assert.rejects(game.enterGrass());
    assert.ok(Date.now() - start >= 35, 'should not reject before the timeout');
});

test('enterGrass resolves if the player leaves the grass in time', async () => {
    const game = new Game(FAST);
    const pending = game.enterGrass();
    setTimeout(() => assert.equal(game.leaveGrass(), true), 5);
    await pending;
});

test('leaveGrass without being in the grass is a no-op', () => {
    assert.equal(new Game(FAST).leaveGrass(), false);
});

test('capturePokemon resolves after all ticks succeed', async () => {
    let calls = 0;
    const game = new Game({ ...FAST, random: () => { calls++; return 0; } });
    await game.capturePokemon();
    assert.equal(calls, 3);
});

test('capturePokemon rejects as soon as one tick fails', async () => {
    const rolls = [0, 0.99, 0];
    let calls = 0;
    const game = new Game({ ...FAST, random: () => rolls[calls++] });
    await assert.rejects(game.capturePokemon());
    assert.equal(calls, 2, 'should stop at the failed tick');
});

test('capture odds with default rules are about 0.8^3', async () => {
    let seed = 42;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const game = new Game({ captureTickMs: 0, random });
    const runs = 2000;
    let caught = 0;
    for (let i = 0; i < runs; i++) {
        await game.capturePokemon().then(() => caught++, () => {});
    }
    assert.ok(Math.abs(caught / runs - 0.512) < 0.04, `caught ${caught}/${runs}`);
});
