# tools.palv.org family interface

Each family delivers exactly three files (disjoint, no other files touched):
- `app/families/<group>.js` — plain browser JS, no imports, no external requests, no libs.
- `app/mappings/<group>.json` — object: slug -> {"family":"<group>","engine":"<engineName>","config":{...optional}}
  Only include slugs from `app/mappings/input-<group>.json` that are REALLY implemented.
- `app/tests/<group>.test.js` — Node test runnable with `node app/tests/<group>.test.js`, exits non-zero on failure.

Browser contract:
```js
window.ToolFamilies = window.ToolFamilies || {};
window.ToolFamilies.<group> = {
  mount(root, tool) { /* tool = {slug,name,category,engine,config} */ }
};
```
For Node tests, also export pure functions when `typeof module!=="undefined"`: `module.exports={...}`.

Base UI helpers available as `window.TB` (provided by base.js, do not redefine):
- `TB.el(tag, attrs, children)` create element; attrs: class, text, html(safe own markup only), on:{click:fn}, any attr.
- `TB.field(label, control)` labelled wrapper.
- `TB.textarea(placeholder, rows)`, `TB.input(type, placeholder)`, `TB.select(options[{value,label}])`, `TB.button(label, fn, primary)`, `TB.checkbox(label, checked)`, `TB.range(min,max,val,step)`, `TB.number(val,step)`
- `TB.output()` returns {root, set(text), get()} readonly output with Copy + Download buttons.
- `TB.copy(text, btn)` copy with feedback. `TB.download(name, blobOrText, type)`.
- `TB.note(text)` small muted note. `TB.row(...children)` flex row. `TB.stats(pairs)` stat grid.
- `TB.onInput(controls[], fn)` bind input/change events, calls fn once immediately.

Rules:
- Everything client-side. No fetch/XHR/beacon, no external URLs, no tracking.
- Escape user text: never inject user input via innerHTML.
- Honest tools only: if a slug cannot be implemented for real with light JS, leave it OUT of the mapping (it becomes pending). No placeholders, no fake results, no fake "decrypt" of hashes (label hash tools as hash/verify-against-input only).
- Keep it light: shared engines + per-tool config. Aim < 120 KB per family file uncompressed.
- UI text in English. Mobile usable: controls stack, no horizontal overflow.
- Deterministic transforms must have Node tests with expected input/output.
