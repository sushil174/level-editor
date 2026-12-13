import { Level } from '../level/Level.js';
import { PIECES } from '../level/pieces.js';
import { World } from '../../car-playground/src/world/World.js';
import { PROP_TYPES } from '../../car-playground/src/world/props.js';
import { View } from './View.js';
import { settings, VEHICLES } from './Panel.js';

const PLAYGROUND = '../car-playground/';
const KEEP = 'level-editor:current';
const DRIVE = 'level-editor:drive';
const UNDO_LIMIT = 100;

const $ = (id) => document.getElementById(id);
const view = new View($('view'));
const state = { data: null, world: null, selection: null, dragging: false };
let undo = [], redo = [], saved = null;

const snapshot = () => JSON.stringify(state.data);

function load(data) {
    state.data = data;
    state.selection = null;
    undo = []; redo = [];
    saved = snapshot();
    rebuild();
    view.fit(data.size.width, data.size.height);
    panel();
    draw();
}

function blank() {
    return {
        format: 'level', version: 1, name: 'New level',
        size: { width: 160, height: 120 }, ground: 'grass',
        areas: [], pieces: [], props: [],
        starts: [{ vehicle: 'Car', x: 20, y: 60, rotation: 0 }],
    };
}

// Changes are kept in undo as whole snapshots: levels are small.
function commit() {
    const now = snapshot();
    if (now === saved) return;
    undo.push(saved);
    if (undo.length > UNDO_LIMIT) undo.shift();
    redo = [];
    saved = now;
    localStorage.setItem(KEEP, now);
}

function travel(from, to) {
    if (!from.length) return;
    to.push(snapshot());
    state.data = JSON.parse(from.pop());
    saved = snapshot();
    const list = state.selection && listOf(state.selection.kind);
    if (!list || state.selection.index >= list.length) state.selection = null;
    rebuild(); panel(); draw();
}

let rebuildTimer = 0;
function rebuild() {
    clearTimeout(rebuildTimer);
    try {
        state.world = new World(new Level(state.data));
    } catch (e) {
        console.error(e);
    }
}
function rebuildSoon() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => { rebuild(); draw(); }, 120);
}

function listOf(kind) {
    const key = { piece: 'pieces', area: 'areas', prop: 'props', start: 'starts' }[kind];
    return (state.data[key] ??= []);
}

function panel() {
    settings($('settings'), $('title'), state.data, state.selection, (final) => {
        rebuildSoon();
        draw();
        if (final) { commit(); panel(); }
    });
}

function select(selection) {
    state.selection = selection;
    panel();
    draw();
}

function draw() {
    view.draw(state);
}

// ---- adding things ----

function addButtons() {
    const groups = [
        ['Pieces', Object.entries(PIECES).map(([type, t]) => [t.label, () => ({ type })])],
        ['Surfaces', [['Rectangle', () => ({ surface: 'dirt', shape: 'rect', length: 20, width: 10, round: 2 })],
                      ['Ellipse', () => ({ surface: 'mud', shape: 'ellipse', length: 12, width: 8 })]]],
        ['Props', Object.keys(PROP_TYPES).map((type) => [type, () => (type === 'wall' ? { type, blocks: 4 } : { type })])],
        ['Start', [['Vehicle start', () => ({ vehicle: VEHICLES.find((v) => !state.data.starts?.some((s) => s.vehicle === v)) ?? 'Car' })]]],
    ];
    const kinds = { Pieces: 'piece', Surfaces: 'area', Props: 'prop', Start: 'start' };
    for (const [group, items] of groups) {
        const h = document.createElement('h4');
        h.textContent = group;
        const box = document.createElement('div');
        box.className = 'buttons';
        for (const [name, make] of items) {
            const b = document.createElement('button');
            b.textContent = name;
            b.addEventListener('click', () => {
                const kind = kinds[group], list = listOf(kind);
                list.push({ ...make(), x: round(view.cx), y: round(view.cy), rotation: 0 });
                state.selection = { kind, index: list.length - 1 };
                commit(); rebuild(); panel(); draw();
            });
            box.append(b);
        }
        $('add').append(h, box);
    }
}

// ---- mouse ----

let drag = null;
$('view').addEventListener('pointerdown', (e) => {
    const at = view.toWorld(e.offsetX, e.offsetY);
    const hit = e.button === 0 ? view.hit(state.data, at.x, at.y) : null;
    if (hit) {
        const it = listOf(hit.kind)[hit.index];
        drag = { kind: 'move', dx: it.x - at.x, dy: it.y - at.y, moved: false };
        state.selection = { kind: hit.kind, index: hit.index };
        panel();
    } else {
        drag = { kind: 'pan', sx: e.offsetX, sy: e.offsetY, cx: view.cx, cy: view.cy, moved: false };
    }
    try { $('view').setPointerCapture(e.pointerId); } catch {}
    draw();
});
$('view').addEventListener('pointermove', (e) => {
    const at = view.toWorld(e.offsetX, e.offsetY);
    readout(at);
    if (!drag) return;
    if (drag.kind === 'pan') {
        view.cx = drag.cx - (e.offsetX - drag.sx) / view.scale;
        view.cy = drag.cy - (e.offsetY - drag.sy) / view.scale;
        drag.moved = true;
    } else {
        const it = listOf(state.selection.kind)[state.selection.index];
        it.x = round(at.x + drag.dx);
        it.y = round(at.y + drag.dy);
        drag.moved = state.dragging = true;
    }
    draw();
});
$('view').addEventListener('pointerup', () => {
    if (drag?.kind === 'pan' && !drag.moved) select(null);
    if (drag?.kind === 'move' && drag.moved) { state.dragging = false; commit(); rebuild(); panel(); }
    drag = null;
    draw();
});
$('view').addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.shiftKey && state.selection) { turn(Math.sign(e.deltaY || e.deltaX) * 5); return; }
    view.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
    draw();
}, { passive: false });
$('view').addEventListener('contextmenu', (e) => e.preventDefault());

function turn(degrees) {
    const it = listOf(state.selection.kind)[state.selection.index];
    it.rotation = ((((it.rotation ?? 0) + degrees + 180) % 360) + 360) % 360 - 180;
    commit(); rebuildSoon(); panel(); draw();
}

function readout(at) {
    const { data, world } = state;
    const inside = at.x >= 0 && at.y >= 0 && at.x < data.size.width && at.y < data.size.height;
    $('readout').textContent = inside && world
        ? `x ${at.x.toFixed(1)}  y ${at.y.toFixed(1)}\nheight ${world.terrainAt(at.x, at.y).toFixed(2)} m\n${world.surfaceAt(at.x, at.y).name}`
        : 'outside the level';
}

// ---- keys ----

addEventListener('keydown', (e) => {
    if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); return; }
    if (ctrl && e.code === 'KeyY') { e.preventDefault(); travel(redo, undo); return; }
    if (e.code === 'Escape') { select(null); return; }
    if (!state.selection) return;
    const list = listOf(state.selection.kind);
    if (e.code === 'Delete' || e.code === 'Backspace') {
        list.splice(state.selection.index, 1);
        state.selection = null;
        commit(); rebuild(); panel(); draw();
    } else if (ctrl && e.code === 'KeyD') {
        e.preventDefault();
        const copy = structuredClone(list[state.selection.index]);
        copy.x = round(copy.x + 4); copy.y = round(copy.y + 4);
        list.push(copy);
        state.selection = { kind: state.selection.kind, index: list.length - 1 };
        commit(); rebuild(); panel(); draw();
    } else if (e.code === 'KeyQ') turn(-15);
    else if (e.code === 'KeyE') turn(15);
});

// ---- files ----

async function levelList() {
    const list = await (await fetch(PLAYGROUND + 'levels/index.json')).json();
    const select = $('levels');
    select.append(new Option('Open a playground level…', ''));
    for (const { name, file } of list) select.append(new Option(name, PLAYGROUND + 'levels/' + file));
    select.addEventListener('change', async () => {
        if (!select.value) return;
        load(await (await fetch(select.value)).json());
        select.value = '';
    });
}

$('new').addEventListener('click', () => load(blank()));
$('open').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) load(JSON.parse(await file.text()));
    e.target.value = '';
});
$('save').addEventListener('click', () => {
    const blob = new Blob([format(state.data) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (state.data.name || 'level').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
});
$('drive').addEventListener('click', () => {
    localStorage.setItem(DRIVE, JSON.stringify(state.data));
    open(PLAYGROUND + 'index.html?level=editor', 'level-editor-drive');
});

// Small objects on one line, so a level file reads like a list.
export function format(v, pad = '') {
    const one = JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/,(?=[\d[-])/g, ', ')
        .replace(/\{(?=")/g, '{ ').replace(/([^{\s])\}/g, '$1 }');
    if (typeof v !== 'object' || v === null || one.length + pad.length < 150) return one;
    const next = pad + '  ';
    if (Array.isArray(v)) return '[\n' + v.map((x) => next + format(x, next)).join(',\n') + '\n' + pad + ']';
    return '{\n' + Object.entries(v).map(([k, x]) => next + JSON.stringify(k) + ': ' + format(x, next)).join(',\n') + '\n' + pad + '}';
}

const round = (v) => Math.round(v * 2) / 2;

addEventListener('resize', () => { view.resize(); draw(); });
addButtons();
levelList();
const kept = localStorage.getItem(KEEP);
load(kept ? JSON.parse(kept) : blank());
