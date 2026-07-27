# DHGui

**v1.13** — a modern, dependency-free GUI panel for debugging and tuning parameters in the browser.

Drop in a single file, bind your settings object, and iterate in real time.

**Live demo:** [michaelchistyakov.com/projects/dhgui](https://michaelchistyakov.com/projects/dhgui/)

## Features

- Controllers: `int`, `float`, `color`, `checkbox`, `select`, `button`, `text`, `image`, `canvas`, `pose2d`, `pose3d`, `angle`, `joystick`, `bezier`, `range`, `gradient`
- Nested folders with smooth expand / collapse
- Spotlight search over controllers and folders (fuzzy match, layout-agnostic typing, path hints)
- Auto-generate UI from objects via `import()` and `connect()`
- Color detection for hex strings, packed ints (`0xRRGGBB`), and `{ r, g, b[, a] }`
- Persist state with `exportJSON()`, `saveLocal()`, `loadLocal()`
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

speed.onChange((value) => {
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
// options defaults: { width: 280, searchEnabled: true, searchZIndex: 2147483000, theme: 'toggle' }
```

| Option | Default | Description |
| --- | --- | --- |
| `width` | `280` | Initial panel width (px) |
| `searchEnabled` | `true` | Show search icon in the title bar |
| `searchZIndex` | `2147483000` | `z-index` of the search overlay |
| `theme` | `'toggle'` | `'toggle'` shows the theme button; `'dark'` / `'light'` lock a fixed theme |

Passing a number as the third argument is still treated as `width` for compatibility.

### Search

Click the magnifier in the title bar (or call `openSearch()`):

- Matches **controller labels**, **property keys**, and **folder names**
- Ghost autocomplete + up to 5 suggestions with structural paths (`World/Environment/…`)
- Folders are marked with a `Folder` badge
- Arrow keys navigate suggestions; Enter / click expands ancestors, scrolls into view, and highlights the target
- Typing is layout-agnostic via physical key codes (any OS keyboard layout → Latin)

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
| `int(name, value?, min?, max?)` | Integer slider + input |
| `float(name, value?, min?, max?)` | Float slider + input |
| `color(name, value?)` | Color picker (hex) |
| `checkbox(name, value?)` | Boolean toggle |
| `select(name, values, selectedValue?)` | Dropdown |
| `button(name, callback)` | Clickable action |
| `text(value?)` | Read-only text |
| `image(src)` | Image preview |
| `canvas(canvas)` | Live canvas preview |
| `pose2d(name, value?)` | 2D pad on a 10×10 grid; value `{ x, y }` in `0..1` (live readout + animated reset) |
| `pose3d(name, value?)` | Draggable orientation cube; value unit quaternion `{ x, y, z, w }` (live readout + animated reset) |
| `angle(name, value?)` | Angle dial (ray + handle); value radians in `[0, 2π)`, `0` = +X, CCW; UI shows degrees (live readout + animated reset) |
| `joystick(name, value?)` | Joystick pad (unit disk); value `{ x, y }` in `[-1, 1]`, clamped to circle |
| `bezier(name, value?)` | Cubic-bezier easing editor; value `{ x1, y1, x2, y2 }` (CSS `cubic-bezier`) |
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

`import` · `connect` · `exportJSON` · `loadJSON` · `saveLocal` · `loadLocal` · `reset` · `clear` · `destroy`

### Controller / Folder instance

`value()` · `name()` · `title()` · `min()` / `max()` · `onChange()` · `propertyKey()` · `highlight()` · `show()` / `hide()` · `reset()` · `destroy()` · `updateDisplay()`

## This repository

This repo is the **demo / documentation site** for the library (Vite).

```bash
npm install
npm run dev      # local demo
npm run build    # output → dist/
```

Build output:

```
dist/
  index.html
  assets/        # JS, CSS, DHGui.js, images, fonts
```

## License

© 2026 [Michael Chistyakov](https://michaelchistyakov.com)
