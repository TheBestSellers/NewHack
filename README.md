# New Hack

A modern, 2.5D love letter to NetHack. Original code, names and text, built with Three.js.
Play it here: https://claude.ai/artifact/1b8JZaGA6bHhtJp6AEFqAY

## How the code is organized (start here!)

| File | What it does |
| --- | --- |
| `src/fun.json` | **The fun file.** Every monster, item, shop price and shop, with how common each one is. Change it with the Fun File Editor (below) or by hand. |
| `editor/editor.html` | **The Fun File Editor.** A friendly page for changing the fun file. |
| `src/data.js` | Loads the fun file, plus other game facts: spells, weapon families, potion colors, the boss floors. |
| `src/roles.js` | Roles, races, alignments and gods. Rolling abilities, skills and practice, and exercise (abilities grow with use). |
| `src/util.js` | Small helpers: dice rolls like `2d6`, random picks, directions. |
| `src/map.js` | Builds each dungeon floor (rooms + corridors) and works out what you can see. |
| `src/game.js` | The rules engine: turns, combat, items, and all the weird interactions (altars, sinks, fountains, cockatrices, the ward word). |
| `src/magic.js` | Rings, scrolls, eating corpses, body powers, polymorph, boulders and stinking clouds. |
| `src/powers.js` | Monster special powers, bosses and their loot, amulets, new wands, potions and tools, firing arrows. |
| `src/describe.js` | The "Inspect" text for every item: what it does, damage, price, freshness. |
| `src/life.js` | Pets (the stray dog, eggs that hatch), tins and overeating, jelly cubes, spellbooks. |
| `src/stuff.js` | Item weights, encumbrance (Burdened to Overloaded), chests and large boxes with locks and traps. |
| `src/traps.js` | Hidden floor traps (pits, bear traps, trap doors, teleporters and more), searching with s, levitation floating over them. |
| `src/minigames.js` | The attack minigames (ring, charge, aim) and the dodge box. |
| `src/render.js` | The 3D view: lighting, colors, models, effects. `PALETTES` sets each floor's colors. |
| `src/ui.js` | The HUD, message log, menus, keyboard and mouse controls. |
| `src/main.js` | Starts everything. |
| `template.html` | The page layout and styles. |
| `build.py` | Glues it all into one file: `python3 build.py` makes `dist/index.html` (the game) and `dist/editor.html` (the editor). |

## Try this first
Open the Fun File Editor (`play/editor.html` on your computer, or `editor.html` on the website). Find the newt, give it a crown and make it super common. Then press **Play with my changes** and start a new game.

## The Fun File Editor
- Browse, change, copy, add and remove monsters, items and shops. "How common" is the rarity: 0 means it never shows up on its own.
- Every change is saved in your browser right away, and the game uses it next time you start or reload it **in the same browser**. The title screen says "Using your edited fun file" when it does. (Use Chrome or Edge for the files on your computer.)
- New monsters, weapons, armor, food and gems work right away. New potions, scrolls, rings, wands and tools appear and can be sold, but Claude has to write what they do.
- To make changes permanent for everyone: press **Download fun file**, then give the `fun.json` to Claude (or copy it over `src/fun.json` and rebuild).
- **Start over** throws away your changes. **Open a fun file** loads a `fun.json` you downloaded before.

## Play outside Claude
- **On your computer:** open `play/NewHack.html` (double-click it). It works in Chrome, Edge or Firefox on Windows, even offline. Saves are kept in that browser.
- **On the web:** on GitHub, go to Settings → Pages, set Source to "Deploy from a branch", choose `main` and the `/docs` folder, and save. After a minute the game is at `https://thebestsellers.github.io/NewHack/`.
- **Rebuild after changing code:** `python3 build_standalone.py` (it runs `build.py` too).
