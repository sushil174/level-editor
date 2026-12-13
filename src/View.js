import { place, inShape } from '../level/pieces.js';
import { PROP_TYPES, WALL_BLOCK } from '../../car-playground/src/world/props.js';

const DEG = Math.PI / 180;
const PROP_COLORS = { cone: '#ffa300', crate: '#ab5236', wall: '#c2c3c7', rock: '#83769c', box: '#ffccaa' };
const WRECK_COLORS = { red: '#ff004d', blue: '#29adff', green: '#00e436', yellow: '#ffec27' };
const SELECTED = '#ffec27';

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.cx = 100;
        this.cy = 40;
        this.scale = 5;
    }

    fit(width, height) {
        this.resize();
        this.cx = width / 2;
        this.cy = height / 2;
        this.scale = Math.min(this.canvas.width / (width + 10), this.canvas.height / (height + 10));
    }

    resize() {
        const r = this.canvas.getBoundingClientRect();
        this.canvas.width = Math.max(1, Math.round(r.width));
        this.canvas.height = Math.max(1, Math.round(r.height));
    }

    toScreen(x, y) {
        return { x: (x - this.cx) * this.scale + this.canvas.width / 2, y: (y - this.cy) * this.scale + this.canvas.height / 2 };
    }

    toWorld(sx, sy) {
        return { x: (sx - this.canvas.width / 2) / this.scale + this.cx, y: (sy - this.canvas.height / 2) / this.scale + this.cy };
    }

    zoomAt(sx, sy, factor) {
        const before = this.toWorld(sx, sy);
        this.scale = Math.max(0.5, Math.min(80, this.scale * factor));
        const after = this.toWorld(sx, sy);
        this.cx += before.x - after.x;
        this.cy += before.y - after.y;
    }

    draw({ data, world, selection, dragging }) {
        const { ctx, canvas } = this;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const o = this.toScreen(0, 0), w = data.size.width * this.scale, h = data.size.height * this.scale;
        ctx.imageSmoothingEnabled = false;
        if (world) ctx.drawImage(world.image, o.x, o.y, w, h);
        this.#grid(data);

        const sel = (kind, i) => selection?.kind === kind && selection.index === i;
        (data.areas ?? []).forEach((a, i) => this.#area(a, sel('area', i)));
        (data.pieces ?? []).forEach((p, i) => this.#piece(p, sel('piece', i), dragging && sel('piece', i)));
        (data.props ?? []).forEach((p, i) => this.#prop(p, sel('prop', i)));
        (data.starts ?? []).forEach((s, i) => this.#start(s, sel('start', i), s.vehicle === data.drive));
    }

    #grid(data) {
        const { ctx } = this;
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 241, 232, 0.08)';
        ctx.beginPath();
        for (let x = 0; x <= data.size.width; x += 10) {
            const a = this.toScreen(x, 0), b = this.toScreen(x, data.size.height);
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        }
        for (let y = 0; y <= data.size.height; y += 10) {
            const a = this.toScreen(0, y), b = this.toScreen(data.size.width, y);
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
        const o = this.toScreen(0, 0);
        ctx.strokeStyle = 'rgba(255, 241, 232, 0.5)';
        ctx.strokeRect(o.x, o.y, data.size.width * this.scale, data.size.height * this.scale);
    }

    #shapePath(s) {
        const { ctx } = this;
        const p = this.toScreen(s.x, s.y), k = this.scale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((s.rotation ?? 0) * DEG);
        ctx.beginPath();
        if (s.shape === 'ellipse') ctx.ellipse(0, 0, s.length / 2 * k, s.width / 2 * k, 0, 0, 2 * Math.PI);
        else ctx.roundRect(-s.length / 2 * k, -s.width / 2 * k, s.length * k, s.width * k, Math.min(s.round ?? 0, s.length / 2, s.width / 2) * k);
        ctx.restore();
    }

    #area(a, selected) {
        const { ctx } = this;
        ctx.lineWidth = selected ? 2 : 1;
        ctx.setLineDash([]);
        ctx.strokeStyle = selected ? SELECTED : 'rgba(255, 241, 232, 0.25)';
        this.#shapePath(a);
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        for (const m of a.minus ?? []) { this.#shapePath(m); ctx.stroke(); }
        ctx.setLineDash([]);
    }

    #piece(piece, selected, moving) {
        const { ctx } = this;
        const placed = place(piece), p = placed.piece;
        if (selected && !moving) this.#footprint(placed);
        const c = this.toScreen(p.x, p.y);
        if (selected) {
            ctx.strokeStyle = SELECTED;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(c.x, c.y, placed.reach * this.scale, 0, 2 * Math.PI);
            ctx.stroke();
            ctx.setLineDash([]);
        }
        const a = p.rotation * DEG, len = Math.max(14, Math.min(40, 3 * this.scale));
        ctx.strokeStyle = ctx.fillStyle = selected ? SELECTED : '#fff1e8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * len, c.y + Math.sin(a) * len);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(c.x, c.y, 4, 0, 2 * Math.PI);
        ctx.fill();
        if (this.scale > 3 || selected) {
            ctx.font = '11px monospace';
            ctx.fillText(p.type, c.x + 6, c.y - 6);
        }
    }

    #footprint(placed) {
        const { ctx } = this;
        const { x, y } = placed.piece, r = placed.reach;
        const step = Math.max(0.25, (2 * r) / 120);
        ctx.fillStyle = 'rgba(255, 236, 39, 0.22)';
        for (let u = x - r; u < x + r; u += step) {
            for (let v = y - r; v < y + r; v += step) {
                if (Math.abs(placed.height(u + step / 2, v + step / 2)) < 0.01) continue;
                const s = this.toScreen(u, v);
                ctx.fillRect(s.x, s.y, step * this.scale + 0.5, step * this.scale + 0.5);
            }
        }
    }

    #prop(p, selected) {
        const { ctx } = this;
        const type = PROP_TYPES[p.type];
        if (!type) return;
        const c = this.toScreen(p.x, p.y), k = this.scale;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate((p.rotation ?? 0) * DEG);
        ctx.fillStyle = p.type === 'barrel' ? (p.color === 'blue' ? '#29adff' : '#ff004d')
            : p.type === 'wreck' ? WRECK_COLORS[p.color ?? 'red'] : PROP_COLORS[p.type] ?? '#fff1e8';
        ctx.strokeStyle = selected ? SELECTED : '#000000';
        ctx.lineWidth = selected ? 2 : 1;
        ctx.beginPath();
        if (type.shape.kind === 'circle') ctx.arc(0, 0, Math.max(2, type.shape.r * k), 0, 2 * Math.PI);
        else {
            const hx = p.type === 'wall' ? WALL_BLOCK * (p.blocks ?? 1) / 2 : type.shape.hx;
            ctx.rect(-hx * k, -type.shape.hy * k, 2 * hx * k, 2 * type.shape.hy * k);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    #start(s, selected, driven) {
        const { ctx } = this;
        const c = this.toScreen(s.x, s.y), a = (s.rotation ?? 0) * DEG, k = Math.max(6, 1.5 * this.scale);
        ctx.fillStyle = selected ? SELECTED : driven ? '#00e436' : '#fff1e8';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(a) * k * 1.4, c.y + Math.sin(a) * k * 1.4);
        ctx.lineTo(c.x + Math.cos(a + 2.5) * k, c.y + Math.sin(a + 2.5) * k);
        ctx.lineTo(c.x + Math.cos(a - 2.5) * k, c.y + Math.sin(a - 2.5) * k);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = '11px monospace';
        ctx.fillText(s.vehicle, c.x + k + 2, c.y + 4);
    }

    // What's under (x, y), most specific first.
    hit(data, x, y) {
        const near = (list, kind, radius) => {
            let best = null;
            (list ?? []).forEach((it, index) => {
                const d = Math.hypot(it.x - x, it.y - y);
                if (d < radius(it) && (!best || d < best.d)) best = { kind, index, d };
            });
            return best;
        };
        const handle = 8 / this.scale;
        return near(data.starts, 'start', () => Math.max(2, handle * 1.5))
            ?? near(data.props, 'prop', (p) => Math.max(handle, p.type === 'wall' ? WALL_BLOCK * (p.blocks ?? 1) / 2 : 0.6))
            ?? near(data.pieces, 'piece', () => Math.max(1.5, handle))
            ?? this.#pieceUnder(data, x, y)
            ?? this.#areaUnder(data, x, y);
    }

    #pieceUnder(data, x, y) {
        let best = null;
        (data.pieces ?? []).forEach((piece, index) => {
            const placed = place(piece);
            if (Math.abs(placed.height(x, y)) < 0.01) return;
            const d = Math.hypot(piece.x - x, piece.y - y);
            if (!best || d < best.d) best = { kind: 'piece', index, d };
        });
        return best;
    }

    #areaUnder(data, x, y) {
        const areas = data.areas ?? [];
        for (let i = areas.length - 1; i >= 0; i--) if (inShape(areas[i], x, y)) return { kind: 'area', index: i };
        return null;
    }
}
