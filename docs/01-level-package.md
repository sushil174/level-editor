# Step 1: the level package

**Goal:** a file format for places to drive, and the pieces to build them from, readable by any game on the playground's physics.

## The file

```json
{
  "format": "level", "version": 1, "name": "Ramp park",
  "size": { "width": 240, "height": 160 },
  "ground": "grass",
  "areas":  [{ "surface": "dirt", "shape": "rect", "x": 110, "y": 20, "length": 180, "width": 10, "round": 2 }],
  "pieces": [{ "type": "kicker", "x": 85, "y": 20, "length": 5, "angle": 25, "width": 6, "surface": "dirt" }],
  "props":  [{ "type": "barrel", "x": 180, "y": 69, "color": "blue" }],
  "starts": [{ "vehicle": "Monster", "x": 12, "y": 38, "rotation": 0 }],
  "drive": "Monster"
}
```

Meters and degrees throughout. `rotation` is the way a thing faces: 0 is +x, 90 is +y. The playground's [step 29](https://github.com/sushil174/car-playground/blob/main/docs/29-levels.md) explains each field and how it's read. `version` goes up when a change would stop old code reading new files.

## Pieces

A piece is a height function in its own frame: `u` along the way it faces, `v` across it. `place(piece)` turns and moves it into the world, and checks a box around it first (`reach`), so a point far from a piece costs almost nothing. Where pieces overlap, the higher rise wins and the deepest dip is added.

Each type lists its settings as `[default, min, max, step]`. The editor builds its sliders from them, and a file only needs the ones that differ from the defaults.

Any piece can have `"surface"`: it paints that surface wherever it isn't flat. Some paint their own: a boulder's rock, a bog's mud and bog, a stream's water, bands of a slope (`paint`).

### From the playground's world

| Type | Shape |
|---|---|
| `hill` | A round cosine bump |
| `dune` | A ridge, fading toward its ends |
| `boulder` | A dome, steep at its foot; rock |
| `tableTop` | Run-in, kicker at `rise`, flat table, long landing |
| `moguls` | Bumps on a checkerboard, so opposite corners go light |
| `slopes` | A path of slopes, `parts: [[length, degrees], ...]`, corners rounded over 1 m |
| `ledges` | Steps up, then a ramp down |
| `bog` | An oval pit with a trench out the way it faces |
| `stream` | A winding channel: `wiggle` meters each way, every `bend` meters per radian |

These are the playground's old shape functions, unchanged except that they work in their own frame. The playground's world written as a level gives the same heights everywhere, to 2.4 × 10⁻¹³ m, and the same surface in all 64,000 cells.

### Ramps and obstacles

| Type | Shape | Defaults |
|---|---|---|
| `kicker` | A curved ramp: its slope grows evenly from 0 to `angle` at the lip, so `h = ∫ tan(angle·s/length) ds`; the back falls at `back` | 5 m to a 25° lip, 1.13 m high |
| `gapJump` | A kicker, a gap, and a landing ramp as high as the lip × `landingTop`, its front face at `face` | 8 m gap, 45° face |
| `platform` | A ramp up, a flat top, a ramp down, corners rounded | 1 m high, 15° ramps |
| `rollers` | Cosine humps, `count` of them `spacing` apart; short and close, they're whoops | 5 × 0.6 m, 6 m apart |
| `log` | Half a cylinder lying across the way | 0.3 m radius |
| `crater` | A bowl with a raised rim | 4 m radius, 1 m deep |
| `berm` | A banked turn: an arc round x, y at `radius`, from `rotation` turning `sweep`; the ground rises at `bank` across the track, falls over `back` behind it, or longer if that would be steeper than 35°; its ends ease in over `taper`. `bank` goes up to 40° | 15 m radius, 90°, 25° bank, 20 m taper |

The strips (kicker, gap, platform, rollers) have `width` and an `edge` their sides ease down over.

## Sky levels

A level whose `ground` (or an area) is `void` has no ground there: the terrain is `VOID_DEPTH` (30 m) down, and falling into it ends the run. A piece standing on void is a floating island, and its surface is `asphalt` unless it paints its own. `hasVoid` tells whether a level has any. The `finish` surface is asphalt with a black and white chequer: reaching it finishes the run. The playground's Sky road (its step 31) is built this way.

## What the physics can take

Each new piece was driven in the playground by the car and the monster truck at 30, 50 and 70 km/h:

- Kickers, rollers, whoops, logs, the crater and the platform: upright every time.
- A 32° kicker at 70 km/h throws the monster truck into a backflip. A gap jump taken too slow, or landed on the edge of the landing ramp, noses in and flips.
- The banked turn needed a long `taper`: with 6 m, coming into the turn was like hitting a 20–35° ramp, and the monster truck rolled over at 40 km/h. With 20 m it gets round, and the car takes 60 km/h at 22 m radius, where on the flat it slid 26 m wide.
- **A berm's back is never steeper than 35°.** The monster arena's bends are 18 m wide at 30°, 10.4 m high, and the back fell that in 6 m: a 60° face. Going straight over, the monster truck fell 10 m nose first; going along the top it wedged on the edge. Now `back` is lengthened as needed (15 m there), and the truck drives down it, or off the top sideways, and lands on its wheels.
- **A quarter pipe was built and dropped.** The playground's springs push straight up, so a face steeper than about 45° doesn't let a vehicle ride up it: it throws it upward. At 20 km/h it threw the car several meters up and over backwards. That needs wheels that push along the surface, a physics step of its own.

Two rounding bugs were found by measuring every piece's steepest slope: a `slopes` profile is averaged over ±0.5 m, so a piece cut off exactly at its start had a small step there (64° for 2 cm on the platform, 84° on the banked turn's outside). Both now reach 0.5 m further.

## Limits

- One height at each point: no bridges, tunnels, loops or overhangs.
- No faces steeper than about 45° that you're meant to drive on.
- Areas are rectangles and ellipses; there are no free-drawn shapes or paths yet.
