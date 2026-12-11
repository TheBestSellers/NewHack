#!/usr/bin/env python3
"""Builds dist/index.html (the game) and dist/editor.html (the Fun File Editor).

The game page is the template plus every game script, in order. The fun file
(src/fun.json: monsters, items, prices, shops) is tucked in first as NH_FUN_BUILTIN.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).parent
ORDER = ["util.js", "data.js", "roles.js", "map.js", "game.js", "magic.js", "powers.js", "describe.js", "life.js", "stuff.js", "traps.js", "minigames.js", "render.js", "ui.js", "main.js"]

fun_text = (ROOT / "src" / "fun.json").read_text()
fun = json.loads(fun_text)  # stops the build with a clear error if the fun file is broken

# Which monsters and items the game's code (or another entry) mentions by name.
# The editor won't fully delete these, it only stops them from appearing.
code = "\n".join((ROOT / "src" / n).read_text() for n in ORDER if n != "data.js")
code += (ROOT / "src" / "data.js").read_text()  # the boss table lives there
words = set(re.findall(r"['\"`.:]([A-Za-z_]\w*)", code))
for m in fun["monsters"].values():
    for k in ("grows", "drops"):
        if isinstance(m.get(k), str): words.add(m[k])
    words.update(m.get("summons", []))
    words.update(d.get("item", "") for d in m.get("loot", []) if isinstance(d, dict))
    words.update(re.findall(r"lycan:(\w+)", m.get("atk", "")))
protected = sorted(k for k in list(fun["monsters"]) + list(fun["items"]) if k in words)
fun_script = f"window.NH_FUN_BUILTIN = {fun_text.strip()};\nwindow.NH_FUN_PROTECTED = {json.dumps(protected)};"
fun_script += "\n" + (ROOT / "src" / "livefun.js").read_text()  # swaps in the newest published fun file

scripts = [f"<script>\n/* ---- fun.json ---- */\n{fun_script}\n</script>"]
for name in ORDER:
    code = (ROOT / "src" / name).read_text()
    scripts.append(f"<script>\n/* ---- {name} ---- */\n{code}\n</script>")

page = (ROOT / "template.html").read_text().replace("<!--GAME_SCRIPTS-->", "\n".join(scripts))
out = ROOT / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page)
print(f"built {out} ({len(page)//1024} KB)")

# The editor is one standalone page with the fun file baked in
# util.js + minigames.js (the real dodge game, for the Watch button) and render.js (the real
# 3D models, for the model viewer). render.js only loads if three.js did.
preview = "\n".join((ROOT / "src" / n).read_text() for n in ("util.js", "minigames.js"))
preview += "\nif (window.THREE) {\n" + (ROOT / "src" / "render.js").read_text() + "\n}"
editor = (ROOT / "editor" / "editor.html").read_text().replace("/*FUN_BUILTIN*/", fun_script).replace("/*PREVIEW_SCRIPTS*/", preview)
(ROOT / "dist" / "editor.html").write_text(editor)
print(f"built {ROOT / 'dist' / 'editor.html'} ({len(editor)//1024} KB, {len(protected)} protected names)")
