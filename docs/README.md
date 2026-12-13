# Level Editor: how it works

| Step | Topic | What it adds |
|---|---|---|
| [1](01-level-package.md) | The level package | The level file, and the pieces it's built from: each a height in its own frame, turned and placed; the playground's world rewritten as one, height for height |
| [2](02-editor.md) | The editor | A top view of the level drawn by the playground's own world code; select, drag, turn and set up pieces, surfaces, props and starts; undo; save; drive it in the playground |

## Files

| File | What's in it |
|---|---|
| [level/Level.js](../level/Level.js) | Reads a level file: the height and the surface at any point, the props, the starts |
| [level/pieces.js](../level/pieces.js) | Every piece type: its settings, its shape, what it paints; surface area shapes |
| [src/main.js](../src/main.js) | The editor: loading and saving, undo, the mouse and keys, adding things, Drive it |
| [src/View.js](../src/View.js) | The top view: the ground, outlines, the selected piece's footprint, props and starts; what's under the cursor |
| [src/Panel.js](../src/Panel.js) | The right panel: sliders and choices for whatever is selected, or the level's own settings |
