#!/usr/bin/env python3
"""Builds dist/index.html: the page template plus every game script, in order."""
import pathlib

ROOT = pathlib.Path(__file__).parent
ORDER = ["util.js", "data.js", "roles.js", "map.js", "game.js", "magic.js", "powers.js", "describe.js", "life.js", "stuff.js", "minigames.js", "render.js", "ui.js", "main.js"]

scripts = []
for name in ORDER:
    code = (ROOT / "src" / name).read_text()
    scripts.append(f"<script>\n/* ---- {name} ---- */\n{code}\n</script>")

page = (ROOT / "template.html").read_text().replace("<!--GAME_SCRIPTS-->", "\n".join(scripts))
out = ROOT / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page)
print(f"built {out} ({len(page)//1024} KB)")
