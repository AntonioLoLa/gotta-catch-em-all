'use strict';

const fs = require('fs/promises');
const path = require('path');
const cors = require('cors');
const express = require('express');
const { Game } = require('./game');

const DEFAULT_STATE = Object.freeze({ x: 15, y: 6, direction: 'south', pokedex: {} });
const DIRECTIONS = ['north', 'south', 'east', 'west'];

function isValidState(body) {
    return body !== null
        && typeof body === 'object'
        && Number.isInteger(body.x) && body.x >= 0
        && Number.isInteger(body.y) && body.y >= 0
        && DIRECTIONS.includes(body.direction)
        && body.pokedex !== null && typeof body.pokedex === 'object' && !Array.isArray(body.pokedex);
}

/**
 * Builds the Express app.
 * @param {object} options
 * @param {string} options.saveFile  JSON file where the game is persisted.
 * @param {string} [options.publicDir] Folder with the built frontend, served as static files.
 * @param {Game}   [options.game]      Game rules instance (injectable for tests).
 */
function createApp({ saveFile, publicDir, game = new Game() }) {
    const app = express();

    app.use(cors());
    app.use(express.json());
    if (publicDir) app.use(express.static(publicDir));

    // Last saved position, facing direction and Pokédex, or a fresh game.
    app.get('/initial_info', async (req, res) => {
        try {
            res.json(JSON.parse(await fs.readFile(saveFile, 'utf8')));
        } catch (err) {
            if (err.code !== 'ENOENT') console.warn(`Unreadable save file, starting fresh: ${err.message}`);
            res.json(DEFAULT_STATE);
        }
    });

    // Long-polling: answers 200 if the player leaves the grass in time, 400 on a wild encounter.
    app.get('/enter_grass', (req, res) => {
        game.enterGrass()
            .then(() => res.sendStatus(200))
            .catch(() => res.sendStatus(400));
    });

    app.get('/leave_grass', (req, res) => {
        game.leaveGrass();
        res.sendStatus(200);
    });

    // 200 when the Pokémon is caught, 400 when it breaks free.
    app.get('/capture', (req, res) => {
        game.capturePokemon()
            .then(() => res.sendStatus(200))
            .catch(() => res.sendStatus(400));
    });

    app.post('/save', async (req, res) => {
        if (!isValidState(req.body)) return res.sendStatus(400);
        try {
            await fs.mkdir(path.dirname(saveFile), { recursive: true });
            await fs.writeFile(saveFile, JSON.stringify(req.body));
            res.sendStatus(200);
        } catch (err) {
            console.error('Could not save the game:', err);
            res.sendStatus(500);
        }
    });

    // Easter egg: reading the sign triggers the Unown encounter (201 Created).
    app.get('/my_status_code_is_unknown', (req, res) => res.sendStatus(201));

    return app;
}

module.exports = { createApp, DEFAULT_STATE };
