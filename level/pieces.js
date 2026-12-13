// Every piece is placed at x, y (m) and turned by rotation (degrees, the
// way it faces: 0 = +x, 90 = +y). Its shape is worked out in its own
// frame: u along the way it faces, v across it.

const DEG = Math.PI / 180;
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
const bump = (d) => (d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0);

// 1 within half-width w of the middle, easing to 0 over edge outside it.
function sides(v, w, edge) {
    const out = (Math.abs(v) - w) / edge;
    return out <= 0 ? 1 : out >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * out);
}

// A height along a path from slopes, [[length, degrees], ...], each corner
// rounded over 1 m.
export function slopes(parts) {
    let s0 = 0, h0 = 0;
    const list = parts.map(([length, degrees]) => {
        const p = { s0, h0, grade: Math.tan(degrees * DEG), length };
        s0 += length; h0 += p.grade * length;
        return p;
    });
    const sharp = (s) => {
        if (s <= 0) return 0;
        for (const p of list) if (s < p.s0 + p.length) return p.h0 + p.grade * (s - p.s0);
        return h0;
    };
    return (s) => (sharp(s - 0.5) + sharp(s - 0.25) + sharp(s) + sharp(s + 0.25) + sharp(s + 0.5)) / 5;
}

// Each type: its settings (for the editor's sliders: [default, min, max,
// step]), how far it reaches from x, y, its height at (u, v), and the
// surfaces it paints: [{ surface, inside(u, v) }].
export const PIECES = {
    hill: {
        label: 'Hill',
        settings: { radius: [12, 2, 40, 0.5], height: [1.5, 0.1, 8, 0.1] },
        reach: (p) => p.radius,
        height: (p) => (u, v) => p.height * bump(Math.hypot(u, v) / p.radius),
    },
    dune: {
        label: 'Dune',
        settings: { length: [9, 1, 40, 0.5], width: [9, 1, 40, 0.5], height: [1.6, 0.1, 6, 0.1] },
        reach: (p) => Math.hypot(p.length, p.width),
        height: (p) => (u, v) => {
            const along = Math.abs(u) / p.length, across = Math.abs(v) / p.width;
            if (along >= 1 || across >= 1) return 0;
            return p.height * bump(along) * bump(across);
        },
    },
    boulder: {
        label: 'Boulder',
        settings: { radius: [1.2, 0.3, 5, 0.1], height: [0.5, 0.1, 3, 0.05] },
        reach: (p) => p.radius + 0.3,
        height: (p) => (u, v) => {
            const d2 = (u * u + v * v) / (p.radius * p.radius);
            return d2 < 1 ? p.height * Math.sqrt(1 - d2) : 0;
        },
        paint: (p) => [{ surface: 'rock', inside: (u, v) => Math.hypot(u, v) < p.radius + 0.3 }],
    },

    // Run-in curving up, a kicker at `rise`, a flat table, a landing slope
    // back down. Facing the way you drive over it.
    tableTop: {
        label: 'Table-top jump',
        settings: {
            runIn: [2, 0, 6, 0.5], kicker: [6, 1, 20, 0.5], rise: [0.2, 0.05, 1, 0.05],
            table: [4, 0, 30, 0.5], landing: [20, 2, 40, 1], width: [10, 2, 40, 0.5], edge: [4, 0.5, 10, 0.5],
        },
        reach: (p) => Math.hypot(p.kicker + p.table + p.landing, p.width / 2 + p.edge),
        height: (p) => {
            const top = p.rise * (p.kicker - p.runIn / 2);
            const profile = (s) => {
                if (s <= 0) return 0;
                if (s < p.runIn) return p.rise * s * s / (2 * p.runIn);
                if (s < p.kicker) return p.rise * (s - p.runIn / 2);
                if (s < p.kicker + p.table) return top;
                if (s < p.kicker + p.table + p.landing) return top * (1 - (s - p.kicker - p.table) / p.landing);
                return 0;
            };
            return (u, v) => {
                const inside = (p.width / 2 - Math.abs(v)) / p.edge + 1;
                if (inside <= 0) return 0;
                return profile(u) * (inside >= 1 ? 1 : ease(inside));
            };
        },
    },
    moguls: {
        label: 'Moguls',
        settings: {
            length: [20, 4, 60, 1], width: [20, 4, 60, 1],
            spacing: [2.5, 1, 8, 0.1], radius: [2.2, 0.5, 6, 0.1], height: [0.6, 0.1, 2, 0.05],
        },
        reach: (p) => Math.hypot(p.length, p.width) / 2,
        height: (p) => (u, v) => {
            const x = u + p.length / 2, y = v + p.width / 2;
            if (x < 0 || x > p.length || y < 0 || y > p.width) return 0;
            const i = Math.round(x / p.spacing), j = Math.round(y / p.spacing);
            let h = 0;
            for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
                if ((i + di + j + dj) % 2) continue;
                h = Math.max(h, p.height * bump(Math.hypot(x - (i + di) * p.spacing, y - (j + dj) * p.spacing) / p.radius));
            }
            return h * Math.min(1, Math.min(x, p.length - x, y, p.width - y) / 2);
        },
    },
    slopes: {
        label: 'Slopes',
        settings: { width: [10, 2, 40, 0.5], edge: [10, 0.5, 20, 0.5] },
        // parts: [[length m, degrees], ...]; paint: [{ surface, from, to, widen }]
        reach: (p) => Math.hypot(p.parts.reduce((a, [l]) => a + l, 0), p.width / 2 + p.edge),
        height: (p) => {
            const profile = slopes(p.parts), length = p.parts.reduce((a, [l]) => a + l, 0);
            return (u, v) => {
                if (u <= 0 || u > length) return 0;
                return sides(v, p.width / 2, p.edge) * Math.max(0, profile(u));
            };
        },
        paint: (p) => (p.paint ?? []).map((b) => ({
            surface: b.surface,
            inside: (u, v) => u > b.from && u < b.to && Math.abs(v) < p.width / 2 + (b.widen ?? 0),
        })),
    },
    ledges: {
        label: 'Ledges',
        settings: {
            count: [3, 1, 8, 1], step: [0.35, 0.05, 1, 0.05], spacing: [4, 1, 10, 0.5], first: [2, 0, 10, 0.5],
            rise: [0.3, 0.05, 2, 0.05], flat: [14, 2, 40, 1], down: [6, 1, 30, 1], downDegrees: [10, 2, 40, 1],
            width: [20, 2, 40, 1], edge: [3, 0.5, 10, 0.5],
        },
        reach: (p) => Math.hypot(p.flat + p.down + 1, p.width / 2 + p.edge),
        height: (p) => {
            const ramp = slopes([[p.flat, 0], [p.down, -p.downDegrees]]);
            const top = p.count * p.step, end = p.flat + p.down + 1;
            return (u, v) => {
                if (u <= 0 || u > end) return 0;
                let up = 0;
                for (let k = 0; k < p.count; k++) up += Math.min(1, Math.max(0, (u - p.first - k * p.spacing) / p.rise));
                return sides(v, p.width / 2, p.edge) * Math.max(0, Math.min(p.step * up, top + ramp(u)));
            };
        },
    },

    // An oval pit with sticky bog in it, and one trench of mud climbing out
    // the way it faces.
    bog: {
        label: 'Bog',
        settings: { rx: [9, 3, 30, 0.5], ry: [6, 2, 20, 0.5], depth: [1, 0.2, 3, 0.1] },
        reach: (p) => Math.hypot(p.rx + 17, p.ry + 4),
        height: (p) => (u, v) => {
            if (u < -p.rx || u > p.rx + 12 || Math.abs(v) > p.ry) return 0;
            const r = Math.hypot(u / p.rx, v / p.ry);
            const pit = r < 0.6 ? -p.depth : r < 1 ? -p.depth * (0.5 + 0.5 * Math.cos(Math.PI * (r - 0.6) / 0.4)) : 0;
            const across = Math.abs(v);
            let trench = 0;
            if (u > 0 && across < 4) {
                const floor = -Math.max(0, p.depth - Math.max(0, u - p.rx * 0.6) / 11);
                const wall = across < 2.5 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (across - 2.5) / 1.5);
                trench = floor * wall;
            }
            return Math.min(pit, trench);
        },
        paint: (p) => [
            { surface: 'mud', inside: (u, v) => inRect(u, v, 0, -3, 17, 3, 1) },
            { surface: 'bog', inside: (u, v) => Math.hypot(u / p.rx, v / p.ry) <= 1 && !(u > p.rx * 0.6 && Math.abs(v) < 3) },
        ],
    },

    // A winding stream, from x, y the way it faces for `length`.
    stream: {
        label: 'Stream',
        settings: {
            length: [43, 6, 200, 1], depth: [0.6, 0.1, 2, 0.05], water: [2.5, 0.5, 8, 0.1], bank: [2.5, 0.5, 8, 0.1],
            wiggle: [3, 0, 10, 0.5], bend: [6, 1, 30, 0.5], phase: [0, 0, 100, 1],
        },
        reach: (p) => Math.hypot(p.length, 9),
        height: (p) => {
            const middle = (u) => p.wiggle * Math.sin((u + p.phase) / p.bend);
            return (u, v) => {
                if (u < 0 || u > p.length || Math.abs(v) > 9) return 0;
                const across = Math.abs(v + middle(u));
                const ends = Math.min(1, u / 3, (p.length - u) / 3);
                if (across < p.water) return -p.depth * ends;
                if (across < p.water + p.bank) return -p.depth * ends * (0.5 + 0.5 * Math.cos(Math.PI * (across - p.water) / p.bank));
                return 0;
            };
        },
        paint: (p) => [{
            surface: 'water',
            inside: (u, v) => u > 0 && u < p.length && Math.abs(v + p.wiggle * Math.sin((u + p.phase) / p.bend)) < p.water + 0.1,
        }],
    },

    // ---- ramps and obstacles (step 2) ----

    // A curved kicker: its slope grows smoothly from 0 to `angle` at the
    // lip, then the back falls away at `back` degrees.
    kicker: {
        label: 'Kicker',
        settings: { length: [5, 1, 20, 0.5], angle: [25, 5, 50, 1], back: [35, 5, 60, 1], width: [6, 1, 30, 0.5], edge: [1.5, 0.3, 6, 0.1] },
        reach: (p) => Math.hypot(p.length + curve(p.length, p.angle, p.length) / Math.tan(p.back * DEG), p.width / 2 + p.edge),
        height: (p) => {
            const top = curve(p.length, p.angle, p.length), down = top / Math.tan(p.back * DEG);
            return strip(p, (s) => s <= 0 ? 0 : s < p.length ? curve(s, p.angle, p.length) : Math.max(0, top - (s - p.length) * Math.tan(p.back * DEG)), p.length + down);
        },
    },
    // A kicker, a gap, and a landing ramp as high as the lip times
    // `landingTop`: its front face rises at `face` degrees, its back slopes
    // down over `landing`.
    gapJump: {
        label: 'Gap jump',
        settings: {
            length: [5, 1, 20, 0.5], angle: [25, 5, 50, 1], gap: [8, 0, 40, 0.5], landing: [12, 2, 40, 0.5],
            landingTop: [0.9, 0.2, 1.5, 0.05], face: [45, 15, 70, 1], width: [6, 1, 30, 0.5], edge: [1.5, 0.3, 6, 0.1],
        },
        reach: (p) => Math.hypot(p.length + p.gap + p.landing + 2, p.width / 2 + p.edge),
        height: (p) => {
            const top = curve(p.length, p.angle, p.length), land = top * p.landingTop;
            const start = p.length + p.gap, wall = land / Math.tan(p.face * DEG);
            return strip(p, (s) => {
                if (s <= 0) return 0;
                if (s < p.length) return curve(s, p.angle, p.length);
                if (s < p.length + 0.3) return top * (1 - (s - p.length) / 0.3);
                if (s < start) return 0;
                if (s < start + wall) return land * (s - start) / wall;
                return land * Math.max(0, 1 - (s - start - wall) / p.landing);
            }, start + wall + p.landing);
        },
    },
    // A flat-topped block with a ramp up and a ramp down.
    platform: {
        label: 'Platform',
        settings: {
            height: [1, 0.1, 4, 0.05], up: [15, 3, 45, 1], top: [6, 0, 40, 0.5], down: [15, 3, 45, 1],
            width: [8, 1, 30, 0.5], edge: [1.5, 0.3, 6, 0.1],
        },
        reach: (p) => Math.hypot(p.height / Math.tan(p.up * DEG) + p.top + p.height / Math.tan(p.down * DEG) + 0.5, p.width / 2 + p.edge) + 0.5,
        height: (p) => {
            const a = p.height / Math.tan(p.up * DEG), b = p.height / Math.tan(p.down * DEG);
            const profile = slopes([[a, p.up], [p.top, 0], [b, -p.down]]);
            return strip(p, (s) => Math.max(0, profile(s)), a + p.top + b + 0.5, -0.5);
        },
    },
    // Smooth humps one after another; short and close together they're
    // whoops.
    rollers: {
        label: 'Rollers',
        settings: { count: [5, 1, 20, 1], spacing: [6, 1, 20, 0.5], height: [0.6, 0.1, 3, 0.05], width: [8, 1, 40, 0.5], edge: [1.5, 0.3, 6, 0.1] },
        reach: (p) => Math.hypot(p.count * p.spacing, p.width / 2 + p.edge),
        height: (p) => strip(p, (s) => s <= 0 ? 0 : p.height * (0.5 - 0.5 * Math.cos(2 * Math.PI * s / p.spacing)), p.count * p.spacing),
    },
    // A log lying across the way: half a cylinder.
    log: {
        label: 'Log',
        settings: { radius: [0.3, 0.1, 1, 0.05], width: [6, 1, 20, 0.5] },
        reach: (p) => Math.hypot(p.radius, p.width / 2),
        height: (p) => (u, v) => (Math.abs(v) > p.width / 2 || Math.abs(u) >= p.radius ? 0 : Math.sqrt(p.radius ** 2 - u * u)),
    },
    // A round hole with a raised rim.
    crater: {
        label: 'Crater',
        settings: { radius: [4, 1, 20, 0.5], depth: [1, 0.1, 4, 0.1], rim: [0.3, 0, 2, 0.05] },
        reach: (p) => p.radius * 1.5,
        height: (p) => (u, v) => {
            const d = Math.hypot(u, v) / p.radius;
            if (d >= 1.5) return 0;
            return d < 1 ? -p.depth * bump(d) + p.rim * ease(d) : p.rim * bump((d - 1) / 0.5);
        },
    },
    // A banked turn: an arc of track `width` wide round x, y at `radius`,
    // from `rotation` turning `sweep` degrees. Across it the ground rises
    // at `bank` degrees to the outside, then falls over `back`. Its ends
    // ease in over `taper`.
    berm: {
        label: 'Banked turn',
        settings: { radius: [15, 4, 60, 0.5], sweep: [90, 10, 270, 5], width: [8, 2, 20, 0.5], bank: [25, 5, 40, 1], back: [5, 0.5, 15, 0.5], taper: [20, 2, 60, 1] },
        reach: (p) => p.radius + p.width / 2 + bermBack(p) + 0.5,
        height: (p) => {
            const wall = p.width * Math.tan(p.bank * DEG), back = bermBack(p);
            const profile = slopes([[p.width, p.bank], [back, -Math.atan(wall / back) / DEG]]);
            const turn = p.sweep * DEG, inner = p.radius - p.width / 2;
            return (u, v) => {
                let a = Math.atan2(v, u);
                if (a < -0.5) a += 2 * Math.PI;
                const across = Math.hypot(u, v) - inner;
                if (a < 0 || a > turn || across <= -0.5 || across > p.width + back + 0.5) return 0;
                return Math.max(0, profile(across)) * ease(Math.min(a, turn - a) * p.radius / p.taper);
            };
        },
    },
};

// A berm's back: `back` m, or longer if that would be steeper than
// BERM_BACK_MAX. A steeper face throws a vehicle (the springs push
// straight up) or wedges it on the edge.
const BERM_BACK_MAX = 35;   // degrees
function bermBack(p) {
    return Math.max(p.back, p.width * Math.tan(p.bank * DEG) / Math.tan(BERM_BACK_MAX * DEG));
}

// The height along a strip `width` wide, its sides easing down over
// `edge`, from s = `from` to `length` the way it faces.
function strip(p, profile, length, from = 0) {
    return (u, v) => (u <= from || u > length ? 0 : sides(v, p.width / 2, p.edge) * profile(u));
}

// A curved ramp's height at s: its slope grows evenly from 0 to `angle`
// over `length`, so h = ∫ tan(angle · s / length) ds.
function curve(s, angle, length) {
    const k = angle * DEG / length;
    return -Math.log(Math.cos(k * s)) / k;
}

// Areas of one surface: { surface, shape: 'rect' | 'ellipse', x, y,
// length, width, round, rotation, minus: [shapes] }.
export function inShape(s, x, y) {
    const a = (s.rotation ?? 0) * DEG, dx = x - s.x, dy = y - s.y;
    const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
    const inside = s.shape === 'ellipse'
        ? (u / (s.length / 2)) ** 2 + (v / (s.width / 2)) ** 2 <= 1
        : inRect(u, v, -s.length / 2, -s.width / 2, s.length / 2, s.width / 2, s.round ?? 0);
    return inside && !(s.minus ?? []).some((m) => inShape(m, x, y));
}

function inRect(x, y, x1, y1, x2, y2, r) {
    const dx = Math.max(x1 + r - x, 0, x - (x2 - r));
    const dy = Math.max(y1 + r - y, 0, y - (y2 - r));
    return x >= x1 && x <= x2 && y >= y1 && y <= y2 && dx * dx + dy * dy <= r * r;
}

// A piece's settings with any missing ones filled from its type's defaults.
export function withDefaults(piece) {
    const type = PIECES[piece.type];
    const out = { rotation: 0, ...piece };
    for (const [key, [value]] of Object.entries(type.settings)) out[key] ??= value;
    return out;
}

// The piece in world coordinates: its height at (x, y), what it paints,
// and the circle outside which it's flat.
export function place(piece) {
    const p = withDefaults(piece), type = PIECES[p.type];
    const a = p.rotation * DEG, c = Math.cos(a), s = Math.sin(a);
    const local = (x, y) => {
        const dx = x - p.x, dy = y - p.y;
        return [dx * c + dy * s, -dx * s + dy * c];
    };
    const reach = type.reach(p), h = type.height(p);
    return {
        piece: p,
        reach,
        height: (x, y) => {
            if (Math.abs(x - p.x) > reach || Math.abs(y - p.y) > reach) return 0;
            const [u, v] = local(x, y);
            return h(u, v);
        },
        // `surface`, on any piece: painted wherever it isn't flat.
        paint: [...(p.surface ? [{ surface: p.surface, inside: (u, v) => Math.abs(h(u, v)) > 0.01 }] : []), ...(type.paint?.(p) ?? [])].map(({ surface, inside }) => ({
            surface,
            inside: (x, y) => {
                if (Math.abs(x - p.x) > reach || Math.abs(y - p.y) > reach) return false;
                const [u, v] = local(x, y);
                return inside(u, v);
            },
        })),
    };
}
