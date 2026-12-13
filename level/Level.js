// A level: its size, the ground's surfaces and shape, the props standing
// on it and where each vehicle starts. Built from a level file (JSON):
//
//   { format: 'level', version: 1, name, size: { width, height },
//     ground: 'grass', areas: [...], pieces: [...], props: [...], starts: [...] }
//
// The surface 'void' is no ground at all: it's VOID_DEPTH m down, and a
// piece standing on it is a floating island of asphalt.

import { place, inShape } from './pieces.js';

export const LEVEL_VERSION = 1;
export const VOID = 'void';
export const VOID_DEPTH = 30;

export class Level {
    constructor(data) {
        if (data.format !== 'level') throw new Error('not a level file');
        if (data.version > LEVEL_VERSION) throw new Error(`level version ${data.version} is newer than this code (${LEVEL_VERSION})`);
        this.data = data;
        this.name = data.name ?? '';
        this.width = data.size.width;
        this.height = data.size.height;
        this.ground = data.ground ?? 'grass';
        this.areas = data.areas ?? [];
        this.placed = (data.pieces ?? []).map(place);
        this.props = data.props ?? [];
        this.starts = data.starts ?? [];
        this.hasVoid = this.ground === VOID || this.areas.some((a) => a.surface === VOID);
    }

    // Where two pieces rise, the higher wins; where they dip, the deeper
    // one is added.
    terrainAt(x, y) {
        let up = 0, down = 0;
        for (const p of this.placed) {
            const h = p.height(x, y);
            if (h > up) up = h;
            else if (h < down) down = h;
        }
        if (up <= 0 && this.hasVoid && this.#painted(x, y) === VOID) return -VOID_DEPTH;
        return up + down;
    }

    surfaceAt(x, y) {
        const name = this.#painted(x, y);
        if (name !== VOID) return name;
        return this.placed.some((p) => p.height(x, y) > 0) ? 'asphalt' : VOID;
    }

    // The ground, the areas painted in order, then each piece's own paint.
    #painted(x, y) {
        let name = this.ground;
        for (const a of this.areas) if (inShape(a, x, y)) name = a.surface;
        for (const p of this.placed) for (const paint of p.paint) if (paint.inside(x, y)) name = paint.surface;
        return name;
    }

    startOf(vehicle) {
        return this.starts.find((s) => s.vehicle === vehicle);
    }
}
