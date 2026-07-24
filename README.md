# DHGui

**v1.07** — a modern, dependency-free GUI panel for debugging and tuning parameters in the browser.

Drop in a single file, bind your settings object, and iterate in real time.

**Live demo:** [michaelchistyakov.com/projects/dhgui](https://michaelchistyakov.com/projects/dhgui/)

## Features

- Controllers: `int`, `float`, `color`, `checkbox`, `select`, `button`, `text`, `image`, `canvas`
- Nested folders with smooth expand / collapse
- Auto-generate UI from objects via `import()` and `connect()`
- Color detection for hex strings, packed ints (`0xRRGGBB`), and `{ r, g, b[, a] }`
- Persist state with `exportJSON()`, `saveLocal()`, `loadLocal()`
- Draggable panel, resizable width, shake gesture to toggle folders
- Dark & light themes, style isolation via Shadow DOM
- Viewport-fixed layout with a compact mode on narrow screens
- Touch-friendly

## Install

Copy `DHGui.js` into your project (from [`public/assets/DHGui.js`](public/assets/DHGui.js) or [`src/lib/DHGui.js`](src/lib/DHGui.js)).

No npm package required — one ES module file, zero runtime dependencies.

```js
import DHGui from './DHGui.js';

const gui = new DHGui('Settings', document.body);
gui.show();
```

## Quick start

### Manual controllers

```js
const speed = gui.int('Speed', 5, 0, 10);
const color = gui.color('Background', '#2563eb');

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
new DHGui(title?, container?, width?)
// defaults: 'DHGui', document.body, 280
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

### Folders

| Method | Description |
| --- | --- |
| `folder(name, boundData?)` | Nested group |
| `bind(data)` | Bind live data (Folder only) |
| `getDataObject()` | Snapshot of folder data |
| `copyData()` | Copy as JS object literal |

### Visibility & layout

`show` / `hide` · `toggle` · `expand` / `collapse` · `open` / `close` · `expandAll` / `collapseAll` · `constrainToViewport` · `toggleTheme`

### Data & lifecycle

`import` · `connect` · `exportJSON` · `loadJSON` · `saveLocal` · `loadLocal` · `reset` · `clear` · `destroy`

### Controller instance

`value()` · `name()` · `title()` · `min()` / `max()` · `onChange()` · `show()` / `hide()` · `reset()` · `destroy()` · `updateDisplay()`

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
