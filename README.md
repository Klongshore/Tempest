# Geode Warden

An original arcade rim shooter that runs in the browser. You are the warden of the living geodes:
glide around the rim of each crystal cave and send resonance pulses down its lanes before the
crystal creatures climbing from the glowing core reach you.

Plain HTML, CSS and JavaScript. No build step and nothing to install to play.

## Play

- **Online:** once GitHub Pages is turned on (see below), play at
  `https://klongshore.github.io/tempest/`.
- **On your computer:** open `index.html` in a browser, or run `npm start` and visit
  `http://localhost:8080`.
- **One file:** `npm run build` writes `dist/geode-warden.html`, the whole game in a single file
  you can copy anywhere.

## Controls

| Action | Keyboard | Mouse | Touch |
| --- | --- | --- | --- |
| Move around the rim | Left/Right arrows or A/D | Move the pointer around the geode | Drag around the geode |
| Pulse | Hold Space or Z | Hold the left button | Keep a finger down |
| Shatter chime | X or Shift | Right-click | Chime button |
| Pause | P or Esc | Pause button | Pause button |
| Mute | M | Mute button | Mute button |

## How it plays

- Ten geodes, each with its own outline and mineral colours: Amethyst Hollow, Citrine Bloom,
  Emerald Step, Opal Crescent, Sapphire Hex, Garnet Trefoil, Jade Ripple, Topaz Teardrop,
  Quartz Saw and Obsidian Rose. Some are closed rings; some are open shelves with ends.
- After geode 10 the outlines repeat, faster and busier each time round.
- Clear every creature to win the geode. You warp down through its core to the next one.
- You start with **3 wardens**. Extra wardens at **10,000** points and then every **20,000**.
- **Shatter chime:** once per geode, ring the whole cave and break every creature in it.
  Save it and you get a **1,000 point** bonus when the geode is cleared.
- Clear bonus: 300 points times the geode number.
- The **top 5 scores** are saved in your browser.

### Creatures

| Creature | First seen | Points | What it does |
| --- | --- | --- | --- |
| Mote | Geode 1 | 150 | Climbs straight up its lane. |
| Skitter | Geode 2 | 200 | Hops from lane to lane as it climbs. |
| Geodite | Geode 3 | 300 | Cracks into two skitters in the lanes beside it. |
| Spark | Geode 4 | 200 | Hovers mid-way, drifts toward you and flicks embers up its lane. Pulse the embers (50) or move away. |
| Rootworm | Geode 5 | 250 | Digs a glowing vein behind it. Veins soak up pulses (10 each chip) and shield what is below. |
| Prism | Geode 7 | 500 | Pulses bounce off while it shimmers. Wait for it to dull. |

Anything that reaches the rim latches on and crawls toward you. Pulse it as it arrives, or it
grabs you.

## Tests

```
npm test
```

Runs the automated tests with Node's built-in test runner (Node 18 or newer). They cover the geode
shapes and lanes, level settings, the game rules (hits, splitting, veins, embers, latching, the
chime, extra lives, level changes, losing lives), the score board, drawing every geode and
creature on a stand-in canvas, and the page and one-file build.

## Turn on GitHub Pages

1. On GitHub, open the repository and go to **Settings > Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Pick the **main** branch and the **/ (root)** folder, then **Save**.
4. After a minute or two the game is live at `https://klongshore.github.io/tempest/`.

## Files

- `index.html`, `style.css`: the page, menus and buttons.
- `src/geometry.js`: geode outlines, lanes and the depth view.
- `src/levels.js`: colours, difficulty and the order creatures arrive in.
- `src/game.js`: the game rules (no drawing, so it can be tested).
- `src/render.js`: drawing on the canvas.
- `src/audio.js`: sounds made with the Web Audio API.
- `src/scores.js`: the top 5 board.
- `src/main.js`: input, menus and the frame loop.
