# New Hack

A modern, 2.5D love letter to NetHack. Original code, names and text, built with Three.js.
Play it here: https://claude.ai/artifact/1b8JZaGA6bHhtJp6AEFqAY

## How the code is organized (start here!)

| File | What it does |
| --- | --- |
| `src/data.js` | **The fun file.** Every monster, item, class and spell. Add a monster here and it shows up in the dungeon. |
| `src/roles.js` | Roles, races, alignments and gods. Rolling abilities, skills and practice, and exercise (abilities grow with use). |
| `src/util.js` | Small helpers: dice rolls like `2d6`, random picks, directions. |
| `src/map.js` | Builds each dungeon floor (rooms + corridors) and works out what you can see. |
| `src/game.js` | The rules engine: turns, combat, items, and all the weird interactions (altars, sinks, fountains, cockatrices, the ward word). |
| `src/magic.js` | Rings, scrolls, eating corpses, body powers, polymorph, boulders and stinking clouds. |
| `src/powers.js` | Monster special powers, bosses and their loot, amulets, new wands, potions and tools, firing arrows. |
| `src/describe.js` | The "Inspect" text for every item: what it does, damage, price, freshness. |
| `src/life.js` | Pets (the stray dog, eggs that hatch), tins and overeating, jelly cubes, spellbooks. |
| `src/stuff.js` | Item weights, encumbrance (Burdened to Overloaded), chests and large boxes with locks and traps. |
| `src/minigames.js` | The attack minigames (ring, charge, aim) and the dodge box. |
| `src/render.js` | The 3D view: lighting, colors, models, effects. `PALETTES` sets each floor's colors. |
| `src/ui.js` | The HUD, message log, menus, keyboard and mouse controls. |
| `src/main.js` | Starts everything. |
| `template.html` | The page layout and styles. |
| `build.py` | Glues it all into one file: `python3 build.py` makes `dist/index.html`. |

## Try this first
Open `src/data.js`, find `newt`, and change its `color` or `hp`. Ask Claude to rebuild and publish, and see your change in the game.

## Play outside Claude
- **On your computer:** open `play/NewHack.html` (double-click it). It works in Chrome, Edge or Firefox on Windows, even offline. Saves are kept in that browser.
- **On the web:** on GitHub, go to Settings → Pages, set Source to "Deploy from a branch", choose `main` and the `/docs` folder, and save. After a minute the game is at `https://thebestsellers.github.io/NewHack/`.
- **Rebuild after changing code:** `python3 build_standalone.py` (it runs `build.py` too).
