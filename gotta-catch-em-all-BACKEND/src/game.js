'use strict';

/**
 * Server-side game rules, expressed as promises.
 *
 * - enterGrass(): the player stepped into tall grass. The promise REJECTS after
 *   `grassTimeoutMs` (a wild encounter happens) unless leaveGrass() resolves it first.
 * - capturePokemon(): a capture takes up to `captureTicks` ticks of `captureTickMs`.
 *   Each tick succeeds with probability `captureChance`; one failed tick means the
 *   Pokémon breaks free (reject), all ticks succeeding means it is caught (resolve).
 */
class Game {
    constructor({
        grassTimeoutMs = 4000,
        captureTickMs = 1000,
        captureTicks = 3,
        captureChance = 0.8,
        random = Math.random,
    } = {}) {
        this.options = { grassTimeoutMs, captureTickMs, captureTicks, captureChance, random };
        this.resolveGrass = null;
    }

    enterGrass() {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.resolveGrass = null;
                reject(new Error('wild encounter'));
            }, this.options.grassTimeoutMs);

            this.resolveGrass = () => {
                clearTimeout(timer);
                this.resolveGrass = null;
                resolve();
            };
        });
    }

    /** Resolves the pending enterGrass() promise, if any. Returns whether there was one. */
    leaveGrass() {
        if (!this.resolveGrass) return false;
        this.resolveGrass();
        return true;
    }

    capturePokemon() {
        const { captureTickMs, captureTicks, captureChance, random } = this.options;

        const tick = (done) => new Promise((resolve, reject) => {
            setTimeout(() => {
                if (random() >= captureChance) {
                    reject(new Error('broke free'));
                } else if (done + 1 === captureTicks) {
                    resolve();
                } else {
                    tick(done + 1).then(resolve, reject);
                }
            }, captureTickMs);
        });

        return tick(0);
    }
}

module.exports = { Game };
