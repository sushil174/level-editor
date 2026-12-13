# Level Editor

Makes the places to drive in for [car-playground](https://github.com/sushil174/car-playground): the ground's shape and surfaces, ramps, jumps, banked turns and obstacles, the props standing on it, and where each vehicle starts. A level is saved as a JSON file. **Drive it** opens the level in the playground with the real physics.

Plain JS. No build step and no libraries, like the playground.

## Running it

Serve the folder that holds both repos. The editor uses the playground's world, surfaces and props to draw a level, and hands levels to it to drive.

```
cd ~/personal
python3 -m http.server 8000
```

- Editor: http://localhost:8000/level-editor/
- Playground: http://localhost:8000/car-playground/

With VS Code's Live Server opened on this folder alone, the playground is outside it. [.vscode/settings.json](.vscode/settings.json) mounts it at `/car-playground`; restart Live Server after changing it.

Open one of the playground's levels from the list, or press **New**. Add pieces from the left panel, drag them into place and set them up on the right. **Drive it** opens the level in a playground tab. **Save** downloads the level file; put it in the playground's `levels/` folder and list it in `levels/index.json`.

## The level package

[level/](level/) is what a game needs to read a level: `Level.js` and `pieces.js`. The playground keeps an unchanged copy in `src/level/`. Copy it again after changing a piece.

The docs explain each step: [docs/README.md](docs/README.md).
