# Step 2: the editor

**Goal:** make and change levels by hand, and drive them straight away.

## The screen

- **Left:** open a level (the playground's, from its `levels/index.json`), New, Open a file, Save, **Drive it**; buttons to add each piece, surface area, prop and vehicle start; what's under the cursor (position, height, surface).
- **Middle:** the level from above. The ground is drawn by the playground's own `World`, with its surfaces and sun shading, so it looks as it will when driven. On top: each piece's handle and the way it faces, surface areas' outlines (cut-outs dashed), props, and vehicle starts (the one you'll drive first in green). The selected piece shows its footprint, where it isn't flat, and its reach.
- **Right:** the selected thing's settings. A piece gets a slider for each of its settings, and a choice of surface to paint it. A list setting (a slope's parts) is a JSON box. With nothing selected: the level's name, size, ground and which vehicle you start in.

## Using it

| | |
|---|---|
| Click | select what's under the cursor: a start, a prop, a piece's handle, a piece's footprint, then a surface area |
| Drag | move it; drag empty ground to pan |
| Wheel | zoom about the cursor |
| Shift+wheel, Q / E | turn it, 5° or 15° |
| Delete, Ctrl+D | remove it, copy it |
| Ctrl+Z, Ctrl+Y | undo, redo |
| Esc | let go, back to the level's settings |

New things are added at the middle of the view, selected, ready to drag.

**Drive it** puts the level in `localStorage` and opens the playground with `?level=editor`, which reads it from there. Both pages must be served from the same folder, so they share an origin.

The level is kept in `localStorage` as you work, so a reload doesn't lose it. **Save** downloads it as a JSON file, with small objects on one line so the file reads as a list.

## How it's built

- **Undo** keeps whole snapshots of the level (up to 100). A level is a few kilobytes, so that's simpler than recording each change.
- **The ground is rebuilt** 120 ms after the last change, not while dragging: building the world for the 240 × 160 m ramp park checks every cell against every piece. While a piece is dragged its handle moves, and the ground catches up when it's let go.
- **The editor reads the playground's code** for the world, the surfaces and the props, so there's one list of each. That's why it needs the playground served next to it.

## Checked

In a headless browser: the ramp park loads; clicking a kicker's handle selects it; dragging it 10 m moves it; E turns it 15°; two undos put it back and redo moves it again; clicking the banked turn's footprint far from its handle selects it; adding a gap jump and deleting it change the piece count; the cursor readout gives 2.33 m on the bank. **Drive it** opens the playground on the ramp park, 240 × 160 m, in the monster truck, with no errors.

## Later change: junk cars

The playground added a `wreck` prop (a junk car 1.1 m tall, that the monster truck crushes flat). The editor lists it with the other props, drawn in its colour, with a colour choice in the panel. To stack one on another, give the upper one a lift of 1.1 m.

## Limits

- No free drawing: areas are rectangles and ellipses, and a road is made of them.
- One piece at a time: no multi-select, no snapping to a grid or to other pieces.
- No 3D preview in the editor; Drive it is the 3D view.

The playground added the Big rig, a 6×6 truck with no trailer, so it's in the vehicle starts list. The `void` and `finish` surfaces can be painted like any other: `void` as the ground or an area makes a sky level, and the track is the areas and pieces left on it.

The playground's steps 33 and 34 added nine more monster trucks, all in the starts list: the Mini, School bus, Muscle car, Dune racer, Shark, Centipede, Tractor and Locomotive (and a Tricycle, taken out in step 37); step 35 the Rocket; step 37 the Roller, the Track car and the Quad track. The centipede and the locomotive are about 11 m long and the track car 8.4 m, so give their starts room.
