import { PIECES, withDefaults } from '../level/pieces.js';
import { SURFACES } from '../../car-playground/src/world/surfaces.js';
import { PROP_TYPES } from '../../car-playground/src/world/props.js';

export const VEHICLES = ['Car', 'Tank', 'Truck', 'Pickup', 'Monster', 'Mini', 'School bus', 'Muscle car', 'Dune racer', 'Shark', 'Centipede', 'Tractor', 'Locomotive', 'Rocket', 'Roller', 'Track car', 'Quad track', 'Big rig', 'Tow truck', 'Bulldozer', '6x6', 'Motorbike', 'Tuk-tuk'];
const SURFACE_NAMES = Object.keys(SURFACES);

// Builds the right panel for what's selected. change(final) is called on
// every edit; final is true when a drag of a slider ends (for undo).
export function settings(element, title, data, selection, change) {
    element.replaceChildren();
    const add = (...nodes) => element.append(...nodes);
    const level = data.size;

    const slider = (target, key, label, min, max, step) => {
        const row = make('label', 'slider');
        const value = make('output');
        const input = make('input');
        Object.assign(input, { type: 'range', min, max, step });
        input.value = target[key];
        value.textContent = round(target[key]);
        input.addEventListener('input', () => { target[key] = Number(input.value); value.textContent = round(target[key]); change(false); });
        input.addEventListener('change', () => change(true));
        row.append(text('span', label), value, input);
        add(row);
    };
    const choice = (target, key, label, options, empty) => {
        const row = make('label', 'field');
        const select = make('select');
        for (const o of empty ? ['', ...options] : options) select.append(new Option(o || empty || '', o));
        select.value = target[key] ?? '';
        select.addEventListener('change', () => {
            if (select.value) target[key] = select.value; else delete target[key];
            change(true);
        });
        row.append(text('span', label), select);
        add(row);
    };
    const json = (target, key, label) => {
        const row = make('label', 'field');
        const area = make('textarea');
        area.value = JSON.stringify(target[key] ?? []);
        area.addEventListener('change', () => {
            try { target[key] = JSON.parse(area.value); area.className = ''; change(true); } catch { area.className = 'bad'; }
        });
        row.append(text('span', label), area);
        add(row);
    };
    const place = (it) => {
        slider(it, 'x', 'x (m)', 0, level.width, 0.5);
        slider(it, 'y', 'y (m)', 0, level.height, 0.5);
        it.rotation ??= 0;
        slider(it, 'rotation', 'Facing (°)', -180, 180, 5);
    };

    if (!selection) {
        title.textContent = 'Level';
        const row = make('label', 'field');
        const name = make('input');
        name.type = 'text';
        name.value = data.name ?? '';
        name.addEventListener('change', () => { data.name = name.value; change(true); });
        row.append(text('span', 'Name'), name);
        add(row);
        slider(data.size, 'width', 'Width (m)', 40, 600, 2);
        slider(data.size, 'height', 'Height (m)', 40, 600, 2);
        choice(data, 'ground', 'Ground', SURFACE_NAMES);
        choice(data, 'drive', 'Drive first', VEHICLES, 'the car');
        add(text('p', `${data.pieces?.length ?? 0} pieces, ${data.areas?.length ?? 0} areas, ${data.props?.length ?? 0} props, ${data.starts?.length ?? 0} starts.\nClick something to change it.`));
        return;
    }

    const list = { piece: data.pieces, area: data.areas, prop: data.props, start: data.starts }[selection.kind];
    const it = list[selection.index];

    if (selection.kind === 'piece') {
        const type = PIECES[it.type];
        title.textContent = type.label;
        Object.assign(it, withDefaults(it));
        place(it);
        for (const [key, [, min, max, step]] of Object.entries(type.settings)) slider(it, key, label(key), min, max, step);
        choice(it, 'surface', 'Paint it', SURFACE_NAMES, 'no paint');
        for (const key of Object.keys(it)) if (typeof it[key] === 'object' && it[key] !== null) json(it, key, label(key));
    } else if (selection.kind === 'area') {
        title.textContent = `Area: ${it.surface}`;
        choice(it, 'surface', 'Surface', SURFACE_NAMES);
        choice(it, 'shape', 'Shape', ['rect', 'ellipse']);
        place(it);
        slider(it, 'length', 'Length (m)', 1, level.width * 1.5, 0.5);
        slider(it, 'width', 'Width (m)', 1, level.height * 1.5, 0.5);
        if (it.shape === 'rect') { it.round ??= 0; slider(it, 'round', 'Round corners (m)', 0, 30, 0.5); }
        json(it, 'minus', 'Cut out (shapes)');
    } else if (selection.kind === 'prop') {
        title.textContent = `Prop: ${it.type}`;
        choice(it, 'type', 'Type', Object.keys(PROP_TYPES));
        place(it);
        it.lift ??= 0;
        slider(it, 'lift', 'Lifted (m, stacked)', 0, 6, 0.05);
        if (it.type === 'wall') { it.blocks ??= 1; slider(it, 'blocks', 'Blocks', 1, 30, 1); }
        if (it.type === 'barrel') choice(it, 'color', 'Colour', ['red', 'blue']);
        if (it.type === 'wreck') choice(it, 'color', 'Colour', ['red', 'blue', 'green', 'yellow']);
    } else {
        title.textContent = `Start: ${it.vehicle}`;
        choice(it, 'vehicle', 'Vehicle', VEHICLES);
        place(it);
    }
}

const label = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const round = (v) => (Number.isInteger(v) ? String(v) : Number(v).toFixed(2).replace(/0+$/, ''));
function make(tag, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    return el;
}
function text(tag, content) {
    const el = make(tag);
    el.textContent = content;
    return el;
}
