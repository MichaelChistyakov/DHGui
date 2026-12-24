# DHGui

**v1.14** — a modern, dependency-free GUI panel for debugging and tuning parameters in the browser.

Drop in a single file, bind your settings object, and iterate in real time. Hold **Shift** while dragging sliders, the pose3d cube, or the aim / heading / stick / ease pads for fine adjustments.

<img src="docs/preview.png" width="377" alt="DHGui panel" />

**Live demo:** [michaelchistyakov.com/projects/dhgui](https://michaelchistyakov.com/projects/dhgui/) · **Source:** [github.com/MichaelChistyakov/DHGui](https://github.com/MichaelChistyakov/DHGui)

## Features

- Controllers: `int`, `float`, `color`, `checkbox`, `select`, `button`, `text`, `image`, `canvas`, `pose2d`, `pose3d`, `angle`, `joystick`, `bezier`, `range`, `gradient`
- **Shift+drag** fine control on `int` / `float` sliders (step by decimals / ±1), on `pose3d` (slower rotation), and on `pose2d` / `angle` / `joystick` / `bezier` (10× slower pointer movement)
- Canvas pads (`pose2d`, `pose3d`, `angle`, `joystick`, `bezier`) have a small reset button in the top-right corner that returns the value to its initial one; folder headers have a reset button (on hover) that resets every controller inside, and the panel header has a reset button for the whole panel
- `decimals(n)` on floats — display + fine-step precision
- Status marks (`NEW` / `EXPERIMENTAL` / `ESSENTIAL` / `DANGEROUS`) with line icons next to the label
- Lock / unlock controllers (dimmed, non-interactive)
- Native hover tooltips via `title()`
- Nested folders with smooth expand / collapse; opening a folder near the bottom scrolls the panel so its content fits into view
- Spotlight search over controllers and folders (fuzzy match, Russian and English input in the active keyboard layout, path hints)
- Auto-generate UI from objects via `import()` and `connect()`
- Color detection for hex strings, packed ints (`0xRRGGBB`), and `{ r, g, b[, a] }`
- Persist state with `exportJSON()`, `saveLocal()`, `loadLocal()`
- Copy button in the title bar (same icon as folder copy, always shown): copies all panel data to the clipboard as a JS object literal, the same way a folder's copy button does
- Optional auto-save to `localStorage` (`autoSaveToLocalStorage`, default `false`): changes are saved automatically and restored at start
- Draggable panel, resizable width, shake gesture to toggle folders
- Dark & light themes (`theme: 'toggle' | 'dark' | 'light'`), style isolation via Shadow DOM
- Viewport-fixed layout with compact density on narrow screens or when the panel is resized below ~240px
- Touch-friendly

## Install

Copy `DHGui.js` into your project (from [`public/assets/DHGui.js`](public/assets/DHGui.js) or [`src/lib/DHGui.js`](src/lib/DHGui.js)).

No npm package required — one ES module file, zero runtime dependencies.

```js
import DHGui from './DHGui.js';

const gui = new DHGui('Settings', document.body, {
  width: 280,
  searchEnabled: true,
  theme: 'toggle', // 'toggle' | 'dark' | 'light'
});
gui.show();
```

## Quick start

### Manual controllers

```js
const speed = gui.int('Speed', 5, 0, 10);
const color = gui.color('Background', '#2563eb');
const aim = gui.pose2d('Aim', { x: 0.5, y: 0.5 });
const orient = gui.pose3d('Orientation'); // { x, y, z, w } quaternion
const heading = gui.angle('Heading', 0); // radians, 0 = +X, CCW
const stick = gui.joystick('Stick', { x: 0.4, y: -0.2 }); // unit disk
const ease = gui.bezier('Ease', { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 });
const band = gui.range('Range', { min: 0.2, max: 0.8 }, 0, 1);
const ramp = gui.gradient('Gradient', [
  { offset: 0, color: '#0f172a' },
  { offset: 1, color: '#38bdf8' },
]);

speed
  .decimals(3)
  .markAs(DHGui.EXPERIMENTAL)
  .title('Playback speed multiplier')
  .onChange((value) => {
    console.log('Speed:', value);
  });

gui.button('Reset', () => gui.reset());
```

### Bind a settings object

```js
gui.connect(mySettings, 4); // max nesting depth
// or
gui.import(mySettings, { name: 'Settings' });
```

### Folders, image & canvas

```js
const media = gui.folder('Media');
media.image('./preview.png');
media.canvas(myCanvasElement);
```

## API overview

### Constructor

```js
new DHGui(title?, container?, options?)
// options defaults: { width: 280, searchEnabled: true, searchZIndex: 2147483000, autoSaveToLocalStorage: false, localStorageKey: 'DHGuiStorage', theme: 'toggle' }
```

| Option | Default | Description |
| --- | --- | --- |
| `width` | `280` | Initial panel width (px) |
| `searchEnabled` | `true` | Show search icon in the title bar |
| `searchZIndex` | `2147483000` | `z-index` of the search overlay |
| `autoSaveToLocalStorage` | `false` | Save changes to `localStorage` automatically and restore them at start |
| `localStorageKey` | `'DHGuiStorage'` | `localStorage` key for auto-save and for `saveLocal()` / `loadLocal()` |
| `theme` | `'toggle'` | `'toggle'` shows the theme button; `'dark'` / `'light'` lock a fixed theme |

Passing a number as the third argument is still treated as `width` for compatibility.

### Search

Click the magnifier in the title bar (or call `openSearch()`):

- Matches **controller labels**, **property keys**, and **folder names**
- Ghost autocomplete + up to 5 suggestions with structural paths (`World/Environment/…`)
- Folders are marked with a `Folder` badge
- Arrow keys navigate suggestions; Enter / click expands ancestors, scrolls into view, and highlights the target
- Search uses the characters entered in the active keyboard layout (including Russian and English); no layout conversion or transliteration is applied

```js
gui.openSearch();
gui.closeSearch();
```

### Theme

```js
// Default: show theme toggle in the title bar
new DHGui('Debug', document.body, { theme: 'toggle' });

// Fixed theme (no toggle button)
new DHGui('Debug', document.body, { theme: 'dark' });
new DHGui('Debug', document.body, { theme: 'light' });

gui.toggleTheme(); // still available programmatically
```

### Controllers

| Method | Description |
| --- | --- |
| `int(name, value?, min?, max?)` | Integer slider + input (**Shift+drag** = ±1 per step) |
| `float(name, value?, min?, max?)` | Float slider + input (**Shift+drag** = fine step; see `decimals()`) |
| `color(name, value?)` | Color picker (hex); the text field accepts any CSS color — hex, `rgb()` / `rgba()`, `hsl()` / `hsla()`, HTML color names — and shows the resulting hex (invalid text falls back to black) |
| `checkbox(name, value?)` | Boolean toggle |
| `select(name, values, selectedValue?)` | Dropdown |
| `button(name, callback)` | Clickable action |
| `text(value?)` | Read-only text |
| `image(src)` | Image preview |
| `canvas(canvas)` | Live canvas preview |
| `pose2d(name, value?)` | 2D pad on a 10×10 grid; value `{ x, y }` in `0..1` (live readout + animated reset; **Shift+drag** = fine movement) |
| `pose3d(name, value?)` | Draggable orientation cube; value unit quaternion `{ x, y, z, w }` (**Shift+drag** = fine rotation; live readout + animated reset) |
| `angle(name, value?)` | Angle dial (ray + handle); value radians in `[0, 2π)`, `0` = +X, CCW; UI shows degrees (live readout + animated reset; **Shift+drag** = fine rotation) |
| `joystick(name, value?)` | Joystick pad (unit disk); value `{ x, y }` in `[-1, 1]`, clamped to circle (**Shift+drag** = fine movement) |
| `bezier(name, value?)` | Cubic-bezier easing editor; value `{ x1, y1, x2, y2 }` (CSS `cubic-bezier`; **Shift+drag** = fine movement) |
| `range(name, value?, boundMin?, boundMax?)` | Dual-thumb range; value `{ min, max }` within bounds |
| `gradient(name, value?)` | Gradient stops; value `[{ offset, color }, …]` (drag stops, drag away to remove, double-click to recolor, click empty to add; min 2 stops) |

### Folders

| Method | Description |
| --- | --- |
| `folder(name, boundData?)` | Nested group |
| `bind(data)` | Bind live data (Folder only) |
| `getDataObject()` | Snapshot of folder data |
| `copyData()` | Copy as JS object literal |

### Visibility & layout

`show` / `hide` · `toggle` · `expand` / `collapse` · `open` / `close` · `expandAll` / `collapseAll` · `constrainToViewport` · `toggleTheme` · `openSearch` / `closeSearch`

### Data & lifecycle

`import` · `connect` · `getDataObject` · `exportJSON` · `loadJSON` · `copyData` · `saveLocal` · `loadLocal` · `reset` · `clear` · `destroy`

### Controller instance

| Method | Description |
| --- | --- |
| `value()` | Get / set value |
| `name()` | Get / set label |
| `title(text?)` | Native browser tooltip on hover (`null` / `''` clears) |
| `min()` / `max()` | Range bounds (where applicable) |
| `decimals(n?)` | Float display digits + **Shift+drag** step (`10^-n`; default `3`) |
| `onChange(handler)` | Fired when the value changes |
| `markAs(flag)` | Status icon left of the name |
| `lock()` / `unlock()` / `locked(bool?)` | Dim + disable interaction |
| `propertyKey()` | Bound property key (search) |
| `highlight()` | Brief pulse highlight |
| `show()` / `hide()` | Visibility |
| `reset()` | Restore initial value |
| `destroy()` | Remove from panel |
| `updateDisplay()` | Force visual refresh |

### Marks & lock

```js
controller.markAs(DHGui.NEW)          // 1 — outline star
controller.markAs(DHGui.EXPERIMENTAL) // 2 — warning triangle
controller.markAs(DHGui.ESSENTIAL)    // 3 — bang
controller.markAs(DHGui.DANGEROUS)    // 4 — bomb
controller.markAs(DHGui.NONE)         // 0 — clear

controller.title('What this control does')

controller.lock()    // dimmed + non-interactive
controller.unlock()
controller.locked()  // getter / setter
```

Icon colors follow the active theme (dark / light).

## This repository

This repo is the **demo / documentation site** for the library (Vite).

```bash
npm install
npm run dev      # local demo
npm run build    # sync src/lib/DHGui.js, then output → dist/
npm run sync:lib # manually sync the downloadable library copy
```

Build output:

```
dist/
  index.html
  assets/        # JS, CSS, DHGui.js, images, fonts
```

## License

**Do whatever you want with this code** — use it, modify it, embed it in private or commercial projects, redistribute it or ship it inside your own product. No permission and no fee required.

Attribution is not required, but it is appreciated: keeping the copyright notice in the source or a link to [michaelchistyakov.com](https://michaelchistyakov.com) is enough.

Provided "as is", without warranty of any kind. Full text: [LICENSE](LICENSE).

© 2026 [Michael Chistyakov](https://michaelchistyakov.com)
