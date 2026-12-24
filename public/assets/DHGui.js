// V 1.14

/*
© 2026 Michael Chistyakov https://michaelchistyakov.com

License: do whatever you want with this code — use it, modify it, embed it in
commercial or non-commercial projects, redistribute it. Attribution is not
required, but it is appreciated (keep this notice or link to the site above).
Provided "as is", without warranty of any kind. See the LICENSE file.
*/

/*
DHGui - Modern GUI Panel Utility

Usage:
    const gui = new DHGui('Settings', document.body, { width: 280, searchEnabled: true, searchZIndex: 2147483000, theme: 'toggle' });

    // Manual controllers
    gui.int('Speed', 5, 0, 10);
    gui.float('Intensity', 0.5);
    gui.color('Background', '#ff0000');
    gui.button('Reset', () => { console.log('Reset'); });
    gui.select('Mode', ['Option1', 'Option2']);
    gui.checkbox('Enabled', true);
    gui.pose2d('Aim', { x: 0.5, y: 0.5 });
    gui.pose3d('Orientation', { x: 0, y: 0, z: 0, w: 1 });
    gui.angle('Heading', 0); // radians, 0 = +X, CCW
    gui.joystick('Stick', { x: 0.4, y: -0.2 });
    gui.bezier('Ease', { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 });
    gui.range('Range', { min: 0.2, max: 0.8 }, 0, 1);
    gui.gradient('Gradient', [{ offset: 0, color: '#0f172a' }, { offset: 1, color: '#38bdf8' }]);

    // Folders
    const folder = gui.folder('Advanced');
    folder.int('Value', 10);

    // Auto-generate UI from an object, or connect live bindings
    gui.import(mySettingsObject);
    gui.connect(mySettingsObject);

    // Panel visibility and expand / collapse
    gui.show() / gui.hide()
    gui.expand() / gui.collapse() / gui.open() / gui.close()
    gui.expandAll() / gui.collapseAll()

    // Persistence
    gui.exportJSON() / gui.loadJSON(data)
    gui.saveLocal() / gui.loadLocal()

    // Theme and layout
    gui.toggleTheme()
    gui.openSearch() / gui.closeSearch() // Spotlight search over controllers
    gui.constrainToViewport()

    // Controller methods
    const controller = gui.int('Value', 5);
    controller.value(10) // Set value
    controller.value() // Get value
    controller.decimals(3) // Float display/step precision (thousandths)
    controller.onChange((value) => { console.log(value); })
    controller.markAs(DHGui.EXPERIMENTAL) // NEW / EXPERIMENTAL / ESSENTIAL / DANGEROUS / NONE
    controller.lock() / controller.unlock()
    controller.show() / controller.hide()
    controller.destroy()
    controller.reset() // Reset to initial value

    // Interaction
    // Drag panel by title to move
    // Resize panel from left edge
    // Shake panel horizontally to toggle all folders
    // Fixed to the viewport (does not scroll with the page)
    // Touch-friendly; compact layout on narrow screens
    // Shift+drag slider = fine step (matches float decimals / int ±1)
    // Shift+drag pose3d cube = fine rotation
    // Shift+drag aim / heading / stick / ease pads = 10× slower pointer movement
*/

/** Absolute minimum panel width (px). */
const MIN_WIDTH = 148;
/** Viewport width at/below which the panel uses compact (mobile) metrics. */
const COMPACT_MAX_WIDTH = 640;
/** Panel width at/below which compact density is enabled on a wide viewport. */
const COMPACT_PANEL_WIDTH = 240;
/** Shift+drag on a slider: mouse pixels per one control step (e.g. 0.001). */
const SLIDER_FINE_PX_PER_STEP = 7;
/** Shift+drag on pads/dials (pose2d, angle, joystick, bezier): pointer movement scale. */
const PAD_FINE_DRAG_SCALE = 0.1;
/** Color text field: max characters a CSS color (hex, rgb(), hsl(), name, ...) can need. */
const COLOR_TEXT_MAX_LENGTH = 40;

/** Magnifying-glass icon for the title search button. */
const ICON_SEARCH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.75" cy="6.75" r="4.25"/><path d="M10.25 10.25 L13.5 13.5"/></svg>';

/** Close (X) icon for the search overlay. */
const ICON_CLOSE =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4 L12 12"/><path d="M12 4 L4 12"/></svg>';

/** Half-circle contrast icon for the theme toggle. */
const ICON_THEME =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2.5 A5.5 5.5 0 0 0 8 13.5 Z" fill="currentColor"/></svg>';

/** Default localStorage key for the title-bar copy button and saveLocal()/loadLocal(). */
const DEFAULT_LOCAL_STORAGE_KEY = 'DHGuiStorage';

/** Auto-save delay after a controller value changed (ms). */
const LOCAL_SAVE_DEBOUNCE_MS = 250;

/** Chevron for the custom select trigger. */
const ICON_SELECT_CHEVRON =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6 L8 10.5 L12.5 6"/></svg>';

/** Check mark for the selected option in the custom select menu. */
const ICON_SELECT_CHECK =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5 L6.5 12 L13 4.5"/></svg>';

/** Circular-arrow icon for the reset button on canvas pads. */
const ICON_RESET =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>';

/** Copy icon for folder headers and the title-bar copy button. */
const ICON_FOLDER_COPY =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5.5 2A1.5 1.5 0 0 0 4 3.5V4h-.5A1.5 1.5 0 0 0 2 5.5v7A1.5 1.5 0 0 0 3.5 14h7a1.5 1.5 0 0 0 1.5-1.5V12h.5A1.5 1.5 0 0 0 14 10.5v-7A1.5 1.5 0 0 0 12.5 2h-7zM5 3.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5H12V5.5A1.5 1.5 0 0 0 10.5 4H5v-.5zM3.5 5h7a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-7a.5.5 0 0 1 .5-.5z"/></svg>';

/** Controller mark: NEW (outline star). */
const ICON_MARK_NEW =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 L9.55 6.1 L13.8 6.55 L10.55 9.35 L11.45 13.5 L8 11.4 L4.55 13.5 L5.45 9.35 L2.2 6.55 L6.45 6.1 Z"/></svg>';

/** Controller mark: EXPERIMENTAL (outline warning triangle). */
const ICON_MARK_EXPERIMENTAL =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.4 L14.2 13.2 H1.8 Z"/><path d="M8 6.4 V9.6"/><circle cx="8" cy="11.5" r="0.55" fill="currentColor" stroke="none"/></svg>';

/** Controller mark: ESSENTIAL (outline bang). */
const ICON_MARK_ESSENTIAL =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 2.6 V10"/><circle cx="8" cy="12.6" r="0.7" fill="currentColor" stroke="none"/></svg>';

/** Controller mark: DANGEROUS (outline bomb). */
const ICON_MARK_DANGEROUS =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.4" cy="9.2" r="4"/><path d="M10.1 6.4 L12.2 4.3"/><path d="M12.2 4.3 L13.1 3.1 M12.2 4.3 L13.4 4.9 M12.2 4.3 L11.4 3.1"/></svg>';

/** @type {Record<number, { className: string|null, icon: string|null, title: string|null }>} */
const CONTROLLER_MARKS = {
    0: { className: null, icon: null, title: null },
    1: { className: '_mark-new', icon: ICON_MARK_NEW, title: 'New' },
    2: { className: '_mark-experimental', icon: ICON_MARK_EXPERIMENTAL, title: 'Experimental' },
    3: { className: '_mark-essential', icon: ICON_MARK_ESSENTIAL, title: 'Essential' },
    4: { className: '_mark-dangerous', icon: ICON_MARK_DANGEROUS, title: 'Dangerous' },
};

const CONTROLLER_MARK_CLASSES = Object.values(CONTROLLER_MARKS)
    .map((m) => m.className)
    .filter(Boolean);

/**
 * Animates object properties via requestAnimationFrame.
 * SimpleTweener.to / .add / .remove
 */
class SimpleTweener {
    static _tweens = [];
    static _rafId = null;

    static to(obj, props, durationMs, onUpdate, onComplete, easing = (t) => t) {
        const from = {};
        for (const key in props) {
            from[key] = obj[key] !== undefined ? obj[key] : 0;
        }
        const tween = {
            obj,
            props,
            from,
            duration: durationMs,
            startTime: null,
            onUpdate,
            onComplete,
            easing,
        };
        this.add(tween);
        return tween;
    }

    static add(tween) {
        this.remove(tween.obj);
        tween.startTime = performance.now();
        this._tweens.push(tween);
        if (this._rafId === null) {
            this._rafId = requestAnimationFrame(() => this._tick());
        }
    }

    static remove(target) {
        this._tweens = this._tweens.filter((t) => t.obj !== target);
    }

    static _tick() {
        const now = performance.now();
        this._tweens = this._tweens.filter((tween) => {
            const elapsed = now - tween.startTime;
            const progress = Math.min(1, elapsed / tween.duration);
            const t = tween.easing(progress);
            for (const key in tween.props) {
                const a = tween.from[key];
                const b = tween.props[key];
                tween.obj[key] = a + (b - a) * t;
            }
            if (tween.onUpdate) tween.onUpdate(tween.obj.value);
            if (progress >= 1) {
                if (tween.onComplete) tween.onComplete();
                return false;
            }
            return true;
        });
        if (this._tweens.length > 0) {
            this._rafId = requestAnimationFrame(() => this._tick());
        } else {
            this._rafId = null;
        }
    }
}

/**
 * Folder open/close slide animations.
 */
class Effects {
    /** Minimum slide duration (ms) — used for small expansions. */
    static SLIDE_DURATION_MS = 250;
    /** Maximum slide duration (ms) — reached at SLIDE_MAX_DURATION_HEIGHT_PX and above. */
    static SLIDE_MAX_DURATION_MS = 500;
    /** Content height (px) at which a slide reaches SLIDE_MAX_DURATION_MS. */
    static SLIDE_MAX_DURATION_HEIGHT_PX = 1000;
    /** Vertical slide offset (px) — keep small so content doesn't overlap the title. */
    static SLIDE_Y_OFFSET_PX = 2;

    /** Open select menus (viewport-fixed) that must close when panels/folders collapse. */
    static _openMenus = new Set();

    static registerMenu(controller) {
        Effects._openMenus.add(controller);
    }

    static unregisterMenu(controller) {
        Effects._openMenus.delete(controller);
    }

    static closeAllMenus() {
        for (const controller of Array.from(Effects._openMenus)) {
            if (typeof controller.closeMenu === 'function') controller.closeMenu();
        }
        Effects._openMenus.clear();
    }

    static easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    /**
     * Ease-out (decelerating) curve for folder/panel slides: quick start, braking towards
     * the end, so the expand/collapse lands softly instead of rushing in the middle.
     * @param {number} t - Progress 0..1
     * @returns {number}
     */
    static easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    /**
     * Slide duration scales with the expanded height: SLIDE_DURATION_MS (250ms) for tiny
     * panels, growing linearly up to SLIDE_MAX_DURATION_MS (500ms) at 1000px and taller.
     * @param {number} height - Expanded content height in pixels
     * @returns {number} - Duration in ms
     */
    static slideDurationForHeight(height) {
        const maxHeight = Effects.SLIDE_MAX_DURATION_HEIGHT_PX;
        const h = Math.max(0, Math.min(Number(height) || 0, maxHeight));
        const t = h / maxHeight;
        return Math.round(
            Effects.SLIDE_DURATION_MS +
                t * (Effects.SLIDE_MAX_DURATION_MS - Effects.SLIDE_DURATION_MS)
        );
    }

    static triggerView(target) {
        const c = target.style.willChange;
        target.style.willChange = '';
        target.offsetWidth;
        target.style.willChange = c;
    }

    /**
     * Slides down (expands) an element with height animation.
     * @param {HTMLElement} target
     * @param {Function} [handler]
     */
    static slideDown(target, handler) {
        if (!target) return;
        let ctrl = target.__slideController;
        if (!ctrl) {
            ctrl = target.__slideController = { value: 0, fullHeight: 0 };
        }
        if (ctrl.value >= 1) {
            if (handler && typeof handler === 'function') handler();
            return;
        }
        SimpleTweener.remove(ctrl);

        target.style.display = 'block';
        target.style.overflow = 'hidden';
        target.style.height = 'auto';
        target.offsetHeight;
        ctrl.fullHeight = target.scrollHeight;

        if (ctrl.fullHeight <= 0) {
            // Empty content or a subtree that is still hidden inside a closed parent
            // (e.g. search expands a nested folder before its ancestors): keep it visible,
            // otherwise the animation start state (opacity 0) would stick forever
            target.style.maxHeight = '';
            target.style.overflow = '';
            target.style.display = '';
            target.style.opacity = '';
            target.style.transform = '';
            ctrl.value = 1;
            if (handler && typeof handler === 'function') handler();
            return;
        }

        target.style.maxHeight = '0';
        // Start fully transparent, so the very first frame already renders before the tween runs
        target.style.opacity = '0';
        target.offsetHeight;

        const duration = Effects.slideDurationForHeight(ctrl.fullHeight);

        SimpleTweener.to(
            ctrl,
            { value: 1 },
            duration,
            (value) => {
                target.style.maxHeight = value * ctrl.fullHeight + 'px';
                target.style.opacity = value;
                target.style.transform = `translateY(${-Effects.SLIDE_Y_OFFSET_PX * (1 - value)}px)`;
            },
            () => {
                target.style.maxHeight = '';
                target.style.overflow = '';
                target.style.display = '';
                target.style.opacity = '';
                target.style.transform = '';
                ctrl.value = 1;
                if (handler && typeof handler === 'function') handler();
            },
            Effects.easeOutCubic
        );
    }

    /**
     * Slides up (collapses) an element with height animation.
     * @param {HTMLElement} target
     * @param {Function} [handler]
     */
    static slideUp(target, handler) {
        if (!target) return;
        let ctrl = target.__slideController;
        if (!ctrl) {
            ctrl = target.__slideController = { value: 1, fullHeight: 0 };
        }
        if (ctrl.value <= 0) {
            target.style.display = 'none';
            Effects.closeAllMenus();
            if (handler && typeof handler === 'function') handler();
            return;
        }
        SimpleTweener.remove(ctrl);

        ctrl.fullHeight = target.scrollHeight;
        const duration = Effects.slideDurationForHeight(ctrl.fullHeight);
        target.style.overflow = 'hidden';
        target.style.maxHeight = ctrl.fullHeight + 'px';
        target.offsetHeight;

        SimpleTweener.to(
            ctrl,
            { value: 0 },
            duration,
            (value) => {
                target.style.maxHeight = value * ctrl.fullHeight + 'px';
                target.style.opacity = value;
                target.style.transform = `translateY(${-Effects.SLIDE_Y_OFFSET_PX * (1 - value)}px)`;
            },
            () => {
                target.style.maxHeight = '';
                target.style.overflow = '';
                target.style.display = 'none';
                target.style.opacity = '0';
                target.style.transform = '';
                ctrl.value = 0;

                Effects.triggerView(target);

                if (handler && typeof handler === 'function') handler();
            },
            Effects.easeOutCubic
        );
    }
}

/**
 * Shared helpers: pointer coords, colors, import helpers.
 */
class Utils {
    /**
     * Client coordinates from mouse or touch event (including touchend via changedTouches).
     * @param {MouseEvent|TouchEvent} e
     * @returns {{ x: number, y: number }}
     */
    static getPointerClient(e) {
        if (e.touches && e.touches.length > 0) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        if (e.changedTouches && e.changedTouches.length > 0) {
            return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
        }
        return { x: e.clientX, y: e.clientY };
    }

    /**
     * @param {*} value
     * @returns {boolean}
     */
    static isHexColorString(value) {
        return typeof value === 'string' && (
            /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ||
            /^0x[0-9a-f]{6}$/i.test(value)
        );
    }

    /**
     * Plain { r, g, b } or { r, g, b, a } color object (channels 0–1 or 0–255).
     * @param {*} value
     * @returns {boolean}
     */
    static isRgbColorObject(value) {
        return !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value.constructor === Object &&
            typeof value.r === 'number' &&
            typeof value.g === 'number' &&
            typeof value.b === 'number';
    }

    /**
     * Packed 0xRRGGBB integer whose property name suggests a color.
     * @param {*} value
     * @param {string} [key]
     * @returns {boolean}
     */
    static isPackedColorNumber(value, key) {
        return typeof value === 'number' &&
            Number.isInteger(value) &&
            value >= 0 &&
            value <= 0xffffff &&
            typeof key === 'string' &&
            /color/i.test(key);
    }

    /**
     * @param {*} value
     * @param {string} [key]
     * @returns {boolean}
     */
    static isColorValue(value, key) {
        return Utils.isHexColorString(value) ||
            Utils.isRgbColorObject(value) ||
            Utils.isPackedColorNumber(value, key);
    }

    /**
     * Convert supported color formats to `#rrggbb` for the color input.
     * @param {*} value
     * @returns {string}
     */
    static colorToHex(value) {
        if (typeof value === 'number' && Number.isFinite(value)) {
            return '#' + (value & 0xffffff).toString(16).padStart(6, '0');
        }
        if (Utils.isRgbColorObject(value)) {
            const isUnit = value.r <= 1 && value.g <= 1 && value.b <= 1;
            const to8 = (c) => Math.round(Math.max(0, Math.min(255, isUnit ? c * 255 : c)));
            return '#' + [to8(value.r), to8(value.g), to8(value.b)]
                .map((n) => n.toString(16).padStart(2, '0'))
                .join('');
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (trimmed.startsWith('#')) {
                if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
                    return '#' + trimmed.slice(1).split('').map((c) => c + c).join('');
                }
                return trimmed;
            }
            if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
                return '#' + trimmed.slice(2).padStart(6, '0');
            }
            if (/^[0-9a-f]{6}$/i.test(trimmed)) return '#' + trimmed;
            if (/^[0-9a-f]{3}$/i.test(trimmed)) {
                return '#' + trimmed.split('').map((c) => c + c).join('');
            }
            // Any CSS color string: rgb()/rgba(), hsl()/hsla(), named colors, ...
            const css = Utils.parseCssColor(trimmed);
            if (css) return css;
        }
        return '#ffffff';
    }

    /**
     * Hidden element used to resolve CSS color strings with the browser's own parser.
     * @returns {HTMLDivElement}
     */
    static colorProbe() {
        if (Utils._colorProbe && Utils._colorProbe.isConnected) return Utils._colorProbe;
        const el = document.createElement('div');
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText =
            'position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;';
        (document.body || document.documentElement).appendChild(el);
        Utils._colorProbe = el;
        return el;
    }

    /**
     * Parse any HTML-compatible CSS color into '#rrggbb'. The color string is assigned to a
     * virtual element's background and read back in rgb() form (hsl/rgba/named colors all
     * normalize there); transparent colors keep their rgb triplet.
     * @param {string} text
     * @returns {string|null} - Lowercase hex, or null when the text is not a color
     */
    static parseCssColor(text) {
        const raw = String(text ?? '').trim();
        if (!raw) return null;
        const probe = Utils.colorProbe();
        probe.style.backgroundColor = '';
        probe.style.backgroundColor = raw;
        // Invalid values are ignored by CSSOM, so an empty inline style means "not a color"
        if (!probe.style.backgroundColor) return null;
        const computed = getComputedStyle(probe).backgroundColor || '';
        const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(computed);
        if (!match) return null;
        const toHex = (n) =>
            Math.round(Math.min(255, Math.max(0, Number(n)))).toString(16).padStart(2, '0');
        return '#' + toHex(match[1]) + toHex(match[2]) + toHex(match[3]);
    }

    /**
     * Convert `#rrggbb` back to the original color format used by the bound object.
     * @param {string} hex
     * @param {*} original
     * @returns {*}
     */
    static hexToColorValue(hex, original) {
        const cleaned = String(hex).replace(/^#/, '').toLowerCase().padStart(6, '0').slice(-6);
        const packed = parseInt(cleaned, 16);

        if (typeof original === 'number') {
            return packed;
        }

        if (Utils.isRgbColorObject(original)) {
            const isUnit = original.r <= 1 && original.g <= 1 && original.b <= 1;
            const r8 = parseInt(cleaned.slice(0, 2), 16);
            const g8 = parseInt(cleaned.slice(2, 4), 16);
            const b8 = parseInt(cleaned.slice(4, 6), 16);
            const next = {
                r: isUnit ? r8 / 255 : r8,
                g: isUnit ? g8 / 255 : g8,
                b: isUnit ? b8 / 255 : b8,
            };
            if (typeof original.a === 'number') {
                next.a = original.a;
            }
            return next;
        }

        if (typeof original === 'string' && /^0x/i.test(original)) {
            return '0x' + cleaned;
        }

        return '#' + cleaned;
    }

    /**
     * Create a color controller when the value looks like a color; bind write-back in original format.
     * @param {Folder|DHGui} parentFolder
     * @param {Object} target
     * @param {string} key
     * @param {*} value
     * @returns {boolean}
     */
    static tryCreateColorController(parentFolder, target, key, value) {
        if (!Utils.isColorValue(value, key)) return false;

        const original = value;
        const controller = parentFolder.color(key, Utils.colorToHex(value));
        controller.propertyKey(key);
        controller.onChange((hex) => {
            const next = Utils.hexToColorValue(hex, original);
            if (Utils.isRgbColorObject(original) && target[key] && typeof target[key] === 'object') {
                Object.assign(target[key], next);
            } else {
                target[key] = next;
            }
        });
        return true;
    }

    /**
     * Plain { x, y } pose in unit square (0..1).
     * @param {*} value
     * @returns {boolean}
     */
    static isPose2dValue(value) {
        return !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value.constructor === Object &&
            Object.keys(value).length === 2 &&
            typeof value.x === 'number' &&
            typeof value.y === 'number';
    }

    /**
     * @param {*} value
     * @returns {{ x: number, y: number }}
     */
    static normalizePose2d(value) {
        const x = value && typeof value.x === 'number' ? value.x : 0.5;
        const y = value && typeof value.y === 'number' ? value.y : 0.5;
        return {
            x: Math.min(1, Math.max(0, x)),
            y: Math.min(1, Math.max(0, y)),
        };
    }

    /**
     * Wrap angle to [0, 2π).
     * @param {*} value
     * @returns {number}
     */
    static normalizeAngle(value) {
        let a = typeof value === 'number' && Number.isFinite(value) ? value : 0;
        const twoPi = Math.PI * 2;
        a = a % twoPi;
        if (a < 0) a += twoPi;
        return a;
    }

    /**
     * Shortest-path angle lerp; result wrapped to [0, 2π).
     * @param {number} from
     * @param {number} to
     * @param {number} t
     * @returns {number}
     */
    static lerpAngle(from, to, t) {
        let d = to - from;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return Utils.normalizeAngle(from + d * t);
    }

    /**
     * Joystick stick in the unit disk.
     * @param {*} value
     * @returns {{ x: number, y: number }}
     */
    static normalizeJoystick(value) {
        let x = value && typeof value.x === 'number' ? value.x : 0;
        let y = value && typeof value.y === 'number' ? value.y : 0;
        const len = Math.hypot(x, y);
        if (len > 1) {
            x /= len;
            y /= len;
        }
        return { x, y };
    }

    /**
     * CSS cubic-bezier control points.
     * @param {*} value
     * @returns {{ x1: number, y1: number, x2: number, y2: number }}
     */
    static normalizeBezier(value) {
        const clamp01 = (n, fallback) => {
            const v = typeof n === 'number' && Number.isFinite(n) ? n : fallback;
            return Math.min(1, Math.max(0, v));
        };
        const clampY = (n, fallback) => {
            const v = typeof n === 'number' && Number.isFinite(n) ? n : fallback;
            return Math.min(2, Math.max(-1, v));
        };
        return {
            x1: clamp01(value && value.x1, 0.25),
            y1: clampY(value && value.y1, 0.1),
            x2: clamp01(value && value.x2, 0.25),
            y2: clampY(value && value.y2, 1),
        };
    }

    static isBezierValue(value) {
        return !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value.constructor === Object &&
            typeof value.x1 === 'number' &&
            typeof value.y1 === 'number' &&
            typeof value.x2 === 'number' &&
            typeof value.y2 === 'number';
    }

    static tryCreateBezierController(parentFolder, target, key, value) {
        if (!Utils.isBezierValue(value)) return false;
        const controller = parentFolder.bezier(key, value);
        controller.propertyKey(key);
        controller.onChange((next) => {
            if (target[key] && typeof target[key] === 'object') {
                Object.assign(target[key], next);
            } else {
                target[key] = { ...next };
            }
        });
        return true;
    }

    static normalizeRangeBounds(boundMin, boundMax) {
        let min = typeof boundMin === 'number' && Number.isFinite(boundMin) ? boundMin : 0;
        let max = typeof boundMax === 'number' && Number.isFinite(boundMax) ? boundMax : 1;
        if (max < min) {
            const t = min;
            min = max;
            max = t;
        }
        if (max === min) max = min + 1;
        return { min, max };
    }

    static normalizeRange(value, boundMin = 0, boundMax = 1) {
        const bounds = Utils.normalizeRangeBounds(boundMin, boundMax);
        let a = value && typeof value.min === 'number' ? value.min : bounds.min;
        let b = value && typeof value.max === 'number' ? value.max : bounds.max;
        a = Math.min(bounds.max, Math.max(bounds.min, a));
        b = Math.min(bounds.max, Math.max(bounds.min, b));
        if (a > b) {
            const t = a;
            a = b;
            b = t;
        }
        return { min: a, max: b };
    }

    static isRangeValue(value) {
        return !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value.constructor === Object &&
            Object.keys(value).length === 2 &&
            typeof value.min === 'number' &&
            typeof value.max === 'number';
    }

    static tryCreateRangeController(parentFolder, target, key, value) {
        if (!Utils.isRangeValue(value)) return false;
        const span = Math.abs(value.max - value.min) || 1;
        const pad = span;
        const boundMin = Math.min(value.min, value.max) - pad;
        const boundMax = Math.max(value.min, value.max) + pad;
        const controller = parentFolder.range(key, value, boundMin, boundMax);
        controller.propertyKey(key);
        controller.onChange((next) => {
            if (target[key] && typeof target[key] === 'object') {
                target[key].min = next.min;
                target[key].max = next.max;
            } else {
                target[key] = { min: next.min, max: next.max };
            }
        });
        return true;
    }

    static cloneGradient(stops) {
        return (stops || []).map((s) => ({
            offset: s.offset,
            color: Utils.colorToHex(s.color),
        }));
    }

    static normalizeGradient(value) {
        let stops = Array.isArray(value) ? value : null;
        if (!stops || !stops.length) {
            stops = [
                { offset: 0, color: '#000000' },
                { offset: 1, color: '#ffffff' },
            ];
        }
        const out = stops
            .map((s) => ({
                offset: typeof s.offset === 'number' ? Math.min(1, Math.max(0, s.offset)) : 0,
                color: Utils.colorToHex(s && s.color != null ? s.color : '#ffffff'),
            }))
            .sort((a, b) => a.offset - b.offset);
        if (out.length === 1) {
            out.push({ offset: 1, color: out[0].color });
        }
        return out;
    }

    static isGradientValue(value) {
        return Array.isArray(value) &&
            value.length >= 2 &&
            value.every((s) => s && typeof s === 'object' && typeof s.offset === 'number' && s.color != null);
    }

    static tryCreateGradientController(parentFolder, target, key, value) {
        if (!Utils.isGradientValue(value)) return false;
        const controller = parentFolder.gradient(key, value);
        controller.propertyKey(key);
        controller.onChange((next) => {
            target[key] = Utils.cloneGradient(next);
        });
        return true;
    }

    static lerpHex(a, b, t) {
        const ha = Utils.colorToHex(a).replace('#', '');
        const hb = Utils.colorToHex(b).replace('#', '');
        const parse = (h) => ({
            r: parseInt(h.slice(0, 2), 16),
            g: parseInt(h.slice(2, 4), 16),
            b: parseInt(h.slice(4, 6), 16),
        });
        const ca = parse(ha.length >= 6 ? ha : 'ffffff');
        const cb = parse(hb.length >= 6 ? hb : 'ffffff');
        const rr = Math.round(ca.r + (cb.r - ca.r) * t);
        const gg = Math.round(ca.g + (cb.g - ca.g) * t);
        const bb = Math.round(ca.b + (cb.b - ca.b) * t);
        const hex = ((1 << 24) + (rr << 16) + (gg << 8) + bb).toString(16).slice(1);
        return '#' + hex;
    }

    /**
     * Create a pose2d controller and write back into the bound object.
     * @param {Folder|DHGui} parentFolder
     * @param {Object} target
     * @param {string} key
     * @param {*} value
     * @returns {boolean}
     */
    static tryCreatePose2dController(parentFolder, target, key, value) {
        if (!Utils.isPose2dValue(value)) return false;

        const controller = parentFolder.pose2d(key, value);
        controller.propertyKey(key);
        controller.onChange((next) => {
            if (target[key] && typeof target[key] === 'object') {
                target[key].x = next.x;
                target[key].y = next.y;
            } else {
                target[key] = { x: next.x, y: next.y };
            }
        });
        return true;
    }

    /**
     * Plain unit quaternion { x, y, z, w }.
     * @param {*} value
     * @returns {boolean}
     */
    static isPose3dValue(value) {
        return !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value.constructor === Object &&
            Object.keys(value).length === 4 &&
            typeof value.x === 'number' &&
            typeof value.y === 'number' &&
            typeof value.z === 'number' &&
            typeof value.w === 'number';
    }

    /**
     * @param {*} value
     * @returns {{ x: number, y: number, z: number, w: number }}
     */
    static normalizePose3d(value) {
        let x = value && typeof value.x === 'number' ? value.x : 0;
        let y = value && typeof value.y === 'number' ? value.y : 0;
        let z = value && typeof value.z === 'number' ? value.z : 0;
        let w = value && typeof value.w === 'number' ? value.w : 1;
        const len = Math.hypot(x, y, z, w) || 1;
        return { x: x / len, y: y / len, z: z / len, w: w / len };
    }

    /**
     * @param {{ x: number, y: number, z: number, w: number }} a
     * @param {{ x: number, y: number, z: number, w: number }} b
     * @returns {{ x: number, y: number, z: number, w: number }}
     */
    static quatMultiply(a, b) {
        return {
            x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
            z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
            w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
        };
    }

    /**
     * @param {number} axisX
     * @param {number} axisY
     * @param {number} axisZ
     * @param {number} angle
     * @returns {{ x: number, y: number, z: number, w: number }}
     */
    static quatFromAxisAngle(axisX, axisY, axisZ, angle) {
        const half = angle * 0.5;
        const s = Math.sin(half);
        const c = Math.cos(half);
        const len = Math.hypot(axisX, axisY, axisZ) || 1;
        return {
            x: (axisX / len) * s,
            y: (axisY / len) * s,
            z: (axisZ / len) * s,
            w: c,
        };
    }

    /**
     * Quaternion that rotates unit vector `from` onto unit vector `to`.
     * @param {{ x: number, y: number, z: number }} from
     * @param {{ x: number, y: number, z: number }} to
     * @returns {{ x: number, y: number, z: number, w: number }}
     */
    static quatFromUnitVectors(from, to) {
        let fx = from.x, fy = from.y, fz = from.z;
        let tx = to.x, ty = to.y, tz = to.z;
        const fl = Math.hypot(fx, fy, fz) || 1;
        const tl = Math.hypot(tx, ty, tz) || 1;
        fx /= fl; fy /= fl; fz /= fl;
        tx /= tl; ty /= tl; tz /= tl;
        const dot = fx * tx + fy * ty + fz * tz;
        if (dot > 0.999999) {
            return { x: 0, y: 0, z: 0, w: 1 };
        }
        if (dot < -0.999999) {
            let ax = 0, ay = 1, az = 0;
            if (Math.abs(fx) < 0.1) {
                ax = 1; ay = 0; az = 0;
            }
            // orthogonal axis = cross(from, arbitrary)
            let cx = fy * az - fz * ay;
            let cy = fz * ax - fx * az;
            let cz = fx * ay - fy * ax;
            if (Math.hypot(cx, cy, cz) < 1e-6) {
                cx = 0; cy = 0; cz = 1;
            }
            return Utils.quatFromAxisAngle(cx, cy, cz, Math.PI);
        }
        // cross(from, to)
        const cx = fy * tz - fz * ty;
        const cy = fz * tx - fx * tz;
        const cz = fx * ty - fy * tx;
        return Utils.normalizePose3d({ x: cx, y: cy, z: cz, w: 1 + dot });
    }

    /**
     * Spherical linear interpolation between unit quaternions.
     * @param {{ x: number, y: number, z: number, w: number }} a
     * @param {{ x: number, y: number, z: number, w: number }} b
     * @param {number} t
     * @returns {{ x: number, y: number, z: number, w: number }}
     */
    static quatSlerp(a, b, t) {
        let ax = a.x, ay = a.y, az = a.z, aw = a.w;
        let bx = b.x, by = b.y, bz = b.z, bw = b.w;
        let dot = ax * bx + ay * by + az * bz + aw * bw;
        if (dot < 0) {
            bx = -bx; by = -by; bz = -bz; bw = -bw;
            dot = -dot;
        }
        if (dot > 0.9995) {
            return Utils.normalizePose3d({
                x: ax + (bx - ax) * t,
                y: ay + (by - ay) * t,
                z: az + (bz - az) * t,
                w: aw + (bw - aw) * t,
            });
        }
        const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
        const theta = theta0 * t;
        const s0 = Math.sin(theta0 - theta) / Math.sin(theta0);
        const s1 = Math.sin(theta) / Math.sin(theta0);
        return {
            x: ax * s0 + bx * s1,
            y: ay * s0 + by * s1,
            z: az * s0 + bz * s1,
            w: aw * s0 + bw * s1,
        };
    }

    /** Max CSS size (px) for pose / angle canvases. */
    static POSE_CANVAS_MAX = 200;
    /** Reset animation duration for pose / angle controllers (ms). */
    static POSE_RESET_MS = 150;

    /**
     * Compact number for canvas readouts (trim trailing zeros).
     * @param {number} n
     * @param {number} [digits=2]
     * @returns {string}
     */
    static formatCompactNumber(n, digits = 2) {
        return String(Number(Number(n).toFixed(digits)));
    }

    /**
     * Bottom-left value label on pose / angle canvases.
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text
     * @param {number} cssW
     * @param {number} cssH
     * @param {boolean} light
     */
    static drawCanvasValueLabel(ctx, text, cssW, cssH, light) {
        const fontSize = Math.max(8, Math.min(10, Math.min(cssW, cssH) * 0.06));
        ctx.font = `400 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = light ? 'rgba(0, 0, 0, 0.42)' : 'rgba(255, 255, 255, 0.42)';
        ctx.fillText(text, 5, cssH - 4);
    }

    /**
     * Backing-store scale for crisp canvas on retina (at least 2×).
     * @returns {number}
     */
    static canvasDpr() {
        const dpr = window.devicePixelRatio || 1;
        return Math.max(2, dpr);
    }

    /**
     * Point-in-convex-quad test (screen space).
     * @param {number} x
     * @param {number} y
     * @param {{ x: number, y: number }[]} poly
     * @returns {boolean}
     */
    static pointInPoly(x, y, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i].x, yi = poly[i].y;
            const xj = poly[j].x, yj = poly[j].y;
            const intersect = ((yi > y) !== (yj > y)) &&
                (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-12) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    /**
     * Create a pose3d controller and write back into the bound object.
     * @param {Folder|DHGui} parentFolder
     * @param {Object} target
     * @param {string} key
     * @param {*} value
     * @returns {boolean}
     */
    static tryCreatePose3dController(parentFolder, target, key, value) {
        if (!Utils.isPose3dValue(value)) return false;

        const controller = parentFolder.pose3d(key, value);
        controller.propertyKey(key);
        controller.onChange((next) => {
            if (target[key] && typeof target[key] === 'object') {
                target[key].x = next.x;
                target[key].y = next.y;
                target[key].z = next.z;
                target[key].w = next.w;
            } else {
                target[key] = { x: next.x, y: next.y, z: next.z, w: next.w };
            }
        });
        return true;
    }

    /**
     * Format a value as a JS object literal (for pasting into Settings.js).
     * @param {*} value
     * @param {number} [indent=0]
     * @returns {string}
     */
    static formatJsDataValue(value, indent = 0) {
        const indentStr = '    '.repeat(indent);
        if (value === null) return 'null';
        if (value === undefined) return 'undefined';
        if (Array.isArray(value)) return JSON.stringify(value);
        if (typeof value === 'object') {
            if (
                typeof value.r === 'number' &&
                typeof value.g === 'number' &&
                typeof value.b === 'number'
            ) {
                const a = typeof value.a === 'number' ? value.a : 1;
                return `{ r: ${value.r}, g: ${value.g}, b: ${value.b}, a: ${a} }`;
            }
            const entries = Object.entries(value)
                .filter(([, v]) => v !== undefined)
                .map(([k, v]) => {
                    const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
                    return `${indentStr}    ${key}: ${Utils.formatJsDataValue(v, indent + 1)}`;
                });
            if (entries.length === 0) return '{}';
            return `{\n${entries.join(',\n')}\n${indentStr}}`;
        }
        return JSON.stringify(value);
    }

    /**
     * Synchronous clipboard copy through a hidden textarea inside the given host.
     * Keeps the click a user gesture: async clipboard.writeText often rejects from
     * a closed shadow root / unfocused canvas, and a .catch() fallback is too late
     * for execCommand.
     * @param {Node} host - Where to mount the temporary textarea (shadow root or body)
     * @param {string} text
     * @returns {boolean}
     */
    static copyTextSync(host, text) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0;margin:0;';
            host.appendChild(ta);
            ta.focus();
            ta.select();
            ta.setSelectionRange(0, text.length);
            const ok = document.execCommand('copy');
            host.removeChild(ta);
            return !!ok;
        } catch {
            return false;
        }
    }
}

/**
 * Spotlight-style search overlay: fuzzy match, native keyboard-layout input, ghost autocomplete.
 */
class SearchOverlay {
    /**
     * @param {string} value
     * @returns {string[]}
     */
    static tokens(value) {
        return String(value)
            .replace(/([a-z\d])([A-Z])/g, '$1 $2')
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            .replace(/[_\-.]+/g, ' ')
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
    }

    /**
     * @param {string} a
     * @param {string} b
     * @returns {number}
     */
    static levenshtein(a, b) {
        if (a === b) return 0;
        if (!a.length) return b.length;
        if (!b.length) return a.length;
        const rows = a.length + 1;
        const cols = b.length + 1;
        const prev = new Array(cols);
        const cur = new Array(cols);
        for (let j = 0; j < cols; j++) prev[j] = j;
        for (let i = 1; i < rows; i++) {
            cur[0] = i;
            for (let j = 1; j < cols; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
            }
            for (let j = 0; j < cols; j++) prev[j] = cur[j];
        }
        return prev[cols - 1];
    }

    /**
     * Score how well query matches a target string (lower is better; Infinity = no match).
     * @param {string} query
     * @param {string} target
     * @returns {number}
     */
    static scoreMatch(query, target) {
        const q = query.toLowerCase();
        const t = target.toLowerCase();
        if (!q || !t) return Infinity;
        if (t === q) return 0;
        if (t.startsWith(q)) return 1;
        if (t.includes(q)) return 2 + t.indexOf(q) / Math.max(t.length, 1);

        const tokenList = SearchOverlay.tokens(target);
        for (const token of tokenList) {
            if (token === q) return 1.2;
            if (token.startsWith(q)) return 1.5;
            if (token.includes(q)) return 2.5;
        }

        const maxDist = q.length <= 3 ? 1 : q.length <= 6 ? 2 : 3;
        let best = Infinity;
        if (Math.abs(t.length - q.length) <= maxDist) {
            const d = SearchOverlay.levenshtein(q, t);
            if (d <= maxDist) best = Math.min(best, 4 + d);
        }
        for (const token of tokenList) {
            if (Math.abs(token.length - q.length) > maxDist) continue;
            const d = SearchOverlay.levenshtein(q, token);
            if (d <= maxDist) best = Math.min(best, 4.2 + d);
        }
        return best;
    }

    /**
     * @param {string} raw
     * @returns {string[]}
     */
    static queryVariants(raw) {
        const q = String(raw).trim();
        return q ? [q] : [];
    }

    /**
     * @param {DHGui} gui
     */
    constructor(gui) {
        this.gui = gui;
        this._open = false;
        this._mounted = false;
        this._results = [];
        this._selectedIndex = 0;
        this._unmountTimer = null;

        const zIndex = gui._searchZIndex != null ? gui._searchZIndex : 2147483000;

        this.$host = document.createElement('div');
        this.$host.classList.add('dh-gui-search-host');
        this.$host.style.zIndex = String(zIndex);
        this._shadow = this.$host.attachShadow({ mode: 'closed' });

        const style = document.createElement('style');
        style.textContent = "\n            :host {\n                position: fixed;\n                inset: 0;\n                width: 100%;\n                height: 100%;\n                height: 100dvh;\n                z-index: 2147483000;\n                display: block;\n                visibility: hidden;\n                pointer-events: none;\n                -webkit-tap-highlight-color: transparent;\n                /* Typography starts here: inherited page values (rem-sized line-height, etc.) must not reach the search overlay */\n                font-size: 16px;\n                line-height: 1.4;\n                letter-spacing: normal;\n                box-sizing: border-box;\n                color: #f5f5f7;\n                -webkit-font-smoothing: antialiased;\n            }\n\n            :host(._open),\n            :host(._closing) {\n                visibility: visible;\n            }\n\n            :host(._open) {\n                pointer-events: auto;\n            }\n\n            :host(._closing) {\n                pointer-events: none;\n            }\n\n            /* Selection uses the panel palette instead of the system default */\n            ::selection {\n                background-color: #000000;\n                color: #ebebeb;\n            }\n\n            ::-moz-selection {\n                background-color: #000000;\n                color: #ebebeb;\n            }\n\n            :host(._theme-light) ::selection {\n                background-color: #e0e0e0;\n                color: #1a1a1a;\n            }\n\n            :host(._theme-light) ::-moz-selection {\n                background-color: #e0e0e0;\n                color: #1a1a1a;\n            }\n\n            /* No browser focus rings inside the overlay */\n            :focus,\n            :focus-visible {\n                outline: none !important;\n            }\n\n            .backdrop {\n                position: relative;\n                width: 100%;\n                height: 100%;\n                display: flex;\n                flex-direction: column;\n                align-items: center;\n                justify-content: flex-start;\n                padding:\n                    max(12px, min(18vh, 160px), env(safe-area-inset-top, 0px))\n                    max(16px, env(safe-area-inset-right, 0px))\n                    max(12px, env(safe-area-inset-bottom, 0px))\n                    max(16px, env(safe-area-inset-left, 0px));\n                box-sizing: border-box;\n                overflow: hidden;\n            }\n\n            .backdrop-scrim {\n                position: absolute;\n                inset: 0;\n                background: rgba(8, 10, 14, 0);\n                backdrop-filter: blur(10px);\n                -webkit-backdrop-filter: blur(10px);\n                transition: background-color 0.22s ease;\n                pointer-events: none;\n            }\n\n            :host(._open) .backdrop-scrim {\n                background: rgba(8, 10, 14, 0.52);\n            }\n\n            :host(._closing) .backdrop-scrim {\n                background: rgba(8, 10, 14, 0);\n            }\n\n            .dialog {\n                position: relative;\n                z-index: 1;\n                width: min(560px, 100%);\n                max-width: 100%;\n                max-height: 100%;\n                display: flex;\n                flex-direction: column;\n                align-items: stretch;\n                gap: 0;\n                padding: 0;\n                border-radius: 14px;\n                background: rgba(28, 28, 30, 0.92);\n                border: 1px solid rgba(255, 255, 255, 0.1);\n                box-shadow:\n                    0 18px 50px rgba(0, 0, 0, 0.45),\n                    0 0 0 1px rgba(255, 255, 255, 0.04) inset;\n                color: #f5f5f7;\n                transform: translateY(8px) scale(0.98);\n                opacity: 0;\n                transition:\n                    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),\n                    opacity 0.2s ease;\n                box-sizing: border-box;\n                overflow: hidden;\n                will-change: transform, opacity;\n            }\n\n            :host(._open) .dialog {\n                transform: translateY(0) scale(1);\n                opacity: 1;\n            }\n\n            :host(._closing) .dialog {\n                transform: translateY(6px) scale(0.98);\n                opacity: 0;\n            }\n\n            .input-row {\n                display: flex;\n                align-items: center;\n                gap: 12px;\n                min-height: 52px;\n                padding: 14px 18px;\n                box-sizing: border-box;\n            }\n\n            .dialog-icon {\n                flex-shrink: 0;\n                width: 20px;\n                height: 20px;\n                color: rgba(255, 255, 255, 0.45);\n                display: flex;\n                align-items: center;\n                justify-content: center;\n                pointer-events: none;\n            }\n\n            .dialog-icon svg {\n                width: 18px;\n                height: 18px;\n                display: block;\n            }\n\n            .input-wrap {\n                position: relative;\n                flex: 1;\n                min-width: 0;\n                display: flex;\n                align-items: center;\n            }\n\n            .ghost {\n                position: absolute;\n                inset: 0;\n                pointer-events: none;\n                display: flex;\n                align-items: center;\n                white-space: pre;\n                overflow: hidden;\n                font: 400 16px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;\n                letter-spacing: -0.01em;\n                color: inherit;\n            }\n\n            .ghost .mirror {\n                opacity: 0;\n            }\n\n            .ghost .suffix {\n                opacity: 0.35;\n            }\n\n            .dialog input {\n                position: relative;\n                z-index: 1;\n                flex: 1;\n                width: 100%;\n                min-width: 0;\n                border: 0;\n                outline: none;\n                background: transparent;\n                color: inherit;\n                /* 16px+ avoids iOS input zoom */\n                font: 400 16px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;\n                letter-spacing: -0.01em;\n                padding: 0;\n                margin: 0;\n                -webkit-appearance: none;\n                appearance: none;\n                border-radius: 0;\n            }\n\n            .dialog input::placeholder {\n                color: rgba(255, 255, 255, 0.35);\n            }\n\n            .dialog input::-webkit-search-decoration,\n            .dialog input::-webkit-search-cancel-button {\n                -webkit-appearance: none;\n            }\n\n            .suggestions {\n                list-style: none;\n                margin: 0;\n                padding: 0;\n                border-top: 1px solid transparent;\n                overflow-x: hidden;\n                overflow-y: auto;\n                -webkit-overflow-scrolling: touch;\n                overscroll-behavior: contain;\n                scrollbar-width: none;\n                -ms-overflow-style: none;\n                min-height: 0;\n                height: 0;\n                opacity: 0;\n                box-sizing: border-box;\n                transition:\n                    height 0.22s cubic-bezier(0.22, 1, 0.36, 1),\n                    opacity 0.18s ease,\n                    padding 0.22s ease,\n                    border-color 0.18s ease;\n            }\n\n            .suggestions::-webkit-scrollbar {\n                display: none;\n                width: 0;\n                height: 0;\n            }\n\n            .search-close {\n                flex-shrink: 0;\n                width: 28px;\n                height: 28px;\n                margin: 0;\n                padding: 0;\n                border: 0;\n                border-radius: 6px;\n                background: transparent;\n                color: rgba(255, 255, 255, 0.45);\n                display: flex;\n                align-items: center;\n                justify-content: center;\n                cursor: pointer;\n                -webkit-tap-highlight-color: transparent;\n                transition: color 0.2s ease;\n            }\n\n            .search-close svg {\n                width: 14px;\n                height: 14px;\n                display: block;\n                pointer-events: none;\n            }\n\n            .search-close:hover {\n                color: rgba(255, 255, 255, 0.85);\n            }\n\n            .search-close:active {\n                color: #fff;\n            }\n\n            :host(._theme-light) .search-close {\n                color: rgba(0, 0, 0, 0.35);\n            }\n\n            :host(._theme-light) .search-close:hover {\n                color: rgba(0, 0, 0, 0.75);\n            }\n\n            :host(._theme-light) .search-close:active {\n                color: rgba(0, 0, 0, 0.9);\n            }\n\n            .suggestions._visible {\n                padding: 4px 0 8px;\n                border-top-color: rgba(255, 255, 255, 0.08);\n                opacity: 1;\n            }\n\n            .suggestion {\n                display: flex;\n                align-items: center;\n                gap: 12px;\n                min-height: 40px;\n                padding: 8px 18px;\n                margin: 0 6px;\n                border-radius: 8px;\n                cursor: pointer;\n                box-sizing: border-box;\n                font: 400 14px/1.35 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;\n                color: rgba(245, 245, 247, 0.88);\n                -webkit-tap-highlight-color: transparent;\n                min-width: 0;\n                overflow: hidden;\n                transition: background-color 0.35s ease-out, color 0.35s ease-out;\n            }\n\n            .suggestion:hover,\n            .suggestion._selected {\n                transition: background-color 0.05s ease, color 0.05s ease;\n            }\n\n            .suggestion-label {\n                flex: 0 0 auto;\n                max-width: calc(100% - 56px);\n                overflow: hidden;\n                text-overflow: ellipsis;\n                white-space: nowrap;\n            }\n\n            .suggestion-path {\n                flex: 1 1 0%;\n                margin-left: auto;\n                font-size: 12px;\n                opacity: 0.4;\n                white-space: nowrap;\n                overflow: hidden;\n                text-overflow: ellipsis;\n                min-width: 0;\n                text-align: right;\n            }\n\n            .suggestion-badge {\n                flex: 0 0 auto;\n                font-size: 10px;\n                font-weight: 600;\n                letter-spacing: 0.04em;\n                text-transform: uppercase;\n                opacity: 0.55;\n                padding: 2px 6px;\n                border-radius: 4px;\n                background: rgba(255, 255, 255, 0.08);\n                color: inherit;\n                white-space: nowrap;\n            }\n\n            .suggestion._folder .suggestion-label {\n                font-weight: 600;\n            }\n\n            .suggestion:hover {\n                background: rgba(255, 255, 255, 0.08);\n            }\n\n            .suggestion._selected {\n                background: rgba(255, 255, 255, 0.14);\n                color: #fff;\n            }\n\n            :host(._theme-light) .backdrop-scrim {\n                background: rgba(240, 242, 245, 0);\n            }\n\n            :host(._theme-light._open) .backdrop-scrim {\n                background: rgba(240, 242, 245, 0.62);\n            }\n\n            :host(._theme-light._closing) .backdrop-scrim {\n                background: rgba(240, 242, 245, 0);\n            }\n\n            :host(._theme-light) .dialog {\n                background: rgba(255, 255, 255, 0.94);\n                border-color: rgba(0, 0, 0, 0.08);\n                box-shadow:\n                    0 18px 50px rgba(0, 0, 0, 0.18),\n                    0 0 0 1px rgba(255, 255, 255, 0.6) inset;\n                color: #1d1d1f;\n            }\n\n            :host(._theme-light) .dialog-icon {\n                color: rgba(0, 0, 0, 0.35);\n            }\n\n            :host(._theme-light) .dialog input::placeholder {\n                color: rgba(0, 0, 0, 0.3);\n            }\n\n            :host(._theme-light) .suggestions {\n                border-top-color: rgba(0, 0, 0, 0.08);\n            }\n\n            :host(._theme-light) .suggestion {\n                color: rgba(29, 29, 31, 0.88);\n            }\n\n            :host(._theme-light) .suggestion:hover {\n                background: rgba(0, 0, 0, 0.05);\n            }\n\n            :host(._theme-light) .suggestion._selected {\n                background: rgba(0, 0, 0, 0.09);\n                color: #1d1d1f;\n            }\n\n            :host(._theme-light) .suggestion-path {\n                opacity: 0.45;\n            }\n\n            :host(._theme-light) .suggestion-badge {\n                background: rgba(0, 0, 0, 0.06);\n                opacity: 0.6;\n            }\n\n            @media (max-width: 640px) {\n                .input-row {\n                    min-height: 48px;\n                    padding: 12px 14px;\n                    gap: 10px;\n                }\n\n                .dialog {\n                    border-radius: 12px;\n                }\n\n                .dialog-icon,\n                .dialog-icon svg {\n                    width: 16px;\n                    height: 16px;\n                }\n\n                .search-close {\n                    width: 26px;\n                    height: 26px;\n                }\n\n                .search-close svg {\n                    width: 13px;\n                    height: 13px;\n                }\n\n                .suggestion {\n                    min-height: 44px;\n                    padding: 10px 14px;\n                    margin: 0 4px;\n                    font-size: 15px;\n                }\n            }\n\n            @media (min-width: 641px) {\n                .dialog input,\n                .ghost {\n                    font-size: 18px;\n                }\n            }\n        ";

        this.$backdrop = document.createElement('div');
        this.$backdrop.classList.add('backdrop');

        this.$backdropScrim = document.createElement('div');
        this.$backdropScrim.classList.add('backdrop-scrim');
        // Smooth scrim fade (background blur + transparency).
        // Note: CSS already transitions background-color; we extend it with opacity.
        this.$backdropScrim.style.opacity = '0';
        this.$backdropScrim.style.transition = 'background-color 0.22s ease, opacity 0.22s ease';
        this.$backdrop.appendChild(this.$backdropScrim);

        this.$dialog = document.createElement('div');
        this.$dialog.classList.add('dialog');

        const inputRow = document.createElement('div');
        inputRow.classList.add('input-row');

        const icon = document.createElement('div');
        icon.classList.add('dialog-icon');
        icon.innerHTML = ICON_SEARCH;

        const inputWrap = document.createElement('div');
        inputWrap.classList.add('input-wrap');

        this.$ghost = document.createElement('div');
        this.$ghost.classList.add('ghost');
        this.$ghost.setAttribute('aria-hidden', 'true');

        this.$input = document.createElement('input');
        this.$input.type = 'search';
        this.$input.placeholder = 'Search';
        this.$input.autocomplete = 'off';
        this.$input.spellcheck = false;
        this.$input.setAttribute('aria-label', 'Search');
        this.$input.setAttribute('aria-autocomplete', 'list');

        this.$suggestions = document.createElement('ul');
        this.$suggestions.classList.add('suggestions');
        this.$suggestions.setAttribute('role', 'listbox');

        inputWrap.appendChild(this.$ghost);
        inputWrap.appendChild(this.$input);

        this.$closeBtn = document.createElement('button');
        this.$closeBtn.type = 'button';
        this.$closeBtn.classList.add('search-close');
        this.$closeBtn.tabIndex = -1;
        this.$closeBtn.title = 'Close';
        this.$closeBtn.setAttribute('aria-label', 'Close search');
        this.$closeBtn.innerHTML = ICON_CLOSE;
        this.$closeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.close();
        });

        inputRow.appendChild(icon);
        inputRow.appendChild(inputWrap);
        inputRow.appendChild(this.$closeBtn);
        this.$dialog.appendChild(inputRow);
        this.$dialog.appendChild(this.$suggestions);
        this.$backdrop.appendChild(this.$dialog);
        this._shadow.appendChild(style);
        this._shadow.appendChild(this.$backdrop);

        this.$backdrop.addEventListener('mousedown', (e) => {
            if (e.target === this.$backdrop) {
                e.preventDefault();
                this.close();
            }
        });
        this.$backdrop.addEventListener('touchstart', (e) => {
            if (e.target === this.$backdrop) this.close();
        }, { passive: true });

        this.$dialog.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });

        this.$input.addEventListener('input', () => {
            this._updateResults();
        });

        this.$suggestions.addEventListener('mousedown', (e) => {
            const item = e.target.closest('.suggestion');
            if (!item) return;
            e.preventDefault();
            const index = Number(item.dataset.index);
            const entry = this._results[index];
            if (entry) this._goTo(entry);
        });

        this._onKeyDown = (e) => {
            if (!this._open) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.close();
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                if (!this._results.length) return;
                const len = this._results.length;
                this._selectedIndex = (this._selectedIndex - 1 + len) % len;
                this._syncSelection();
                return;
            }
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                e.stopPropagation();
                if (!this._results.length) return;
                const len = this._results.length;
                this._selectedIndex = (this._selectedIndex + 1) % len;
                this._syncSelection();
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                if (this._results.length) {
                    const entry = this._results[this._selectedIndex] || this._results[0];
                    if (entry) this._goTo(entry);
                } else {
                    this.close();
                }
            }
        };

        this._onViewportChange = () => {
            this._syncViewport();
        };
    }

    _mount() {
        if (this._mounted) return;
        if (this._unmountTimer) {
            clearTimeout(this._unmountTimer);
            this._unmountTimer = null;
        }
        this.gui.shadowRoot.appendChild(this.$host);
        this._mounted = true;
    }

    _unmount() {
        if (!this._mounted || this._open) return;
        if (this.$host.parentNode) {
            this.$host.parentNode.removeChild(this.$host);
        }
        this._mounted = false;
    }

    _syncViewport() {
        if (!this.$host) return;
        const vv = window.visualViewport;
        if (!vv || !this._open) {
            this.$host.style.top = '';
            this.$host.style.left = '';
            this.$host.style.width = '';
            this.$host.style.height = '';
            if (this.$backdrop) {
                this.$backdrop.style.paddingTop = '';
                this.$backdrop.style.paddingBottom = '';
            }
            if (this.$dialog) {
                this.$dialog.style.maxHeight = '';
                this.$dialog.style.marginTop = '';
            }
            return;
        }
        this.$host.style.top = vv.offsetTop + 'px';
        this.$host.style.left = vv.offsetLeft + 'px';
        this.$host.style.width = vv.width + 'px';
        this.$host.style.height = vv.height + 'px';
        this._fitDialog();
    }

    /**
     * Keep the search dialog (input + suggestions) inside the visible
     * visual viewport — lifts it up when the keyboard eats the bottom.
     */
    _fitDialog() {
        if (!this._open || !this.$host || !this.$backdrop || !this.$dialog) return;

        const hostH = this.$host.clientHeight || 0;
        if (hostH <= 0) return;

        const sidePad = 16;
        const minEdge = 8;
        // Desktop-ish top gap, but collapse hard when the keyboard shrinks the viewport.
        let topPad = Math.min(160, Math.max(72, hostH * 0.18));
        if (hostH < 480) topPad = Math.min(topPad, 36);
        if (hostH < 380) topPad = Math.min(topPad, 20);
        if (hostH < 300) topPad = minEdge;
        topPad = Math.max(minEdge, topPad);

        let bottomPad = Math.max(minEdge, Math.min(sidePad, hostH * 0.04));
        const maxDialog = Math.max(96, hostH - topPad - bottomPad);

        this.$backdrop.style.paddingTop = topPad + 'px';
        this.$backdrop.style.paddingBottom = bottomPad + 'px';
        this.$dialog.style.maxHeight = maxDialog + 'px';
        this.$dialog.style.marginTop = '0px';

        // Cap suggestions so the dialog can shrink instead of overflowing.
        if (this.$suggestions) {
            const inputRow = this.$dialog.querySelector('.input-row');
            const inputH = inputRow ? inputRow.offsetHeight : 52;
            const avail = Math.max(0, maxDialog - inputH);
            const natural = this.$suggestions.classList.contains('_visible')
                ? (parseFloat(this.$suggestions.style.height) || this.$suggestions.scrollHeight)
                : 0;
            if (natural > avail + 0.5) {
                this.$suggestions.style.height = avail + 'px';
            }
        }

        // If anything still sticks out below, lift the whole dialog up.
        const lift = () => {
            if (!this._open || !this.$dialog || !this.$host) return;
            const hostRect = this.$host.getBoundingClientRect();
            const dialogRect = this.$dialog.getBoundingClientRect();
            const overflow = dialogRect.bottom - (hostRect.bottom - bottomPad);
            if (overflow <= 1) return;
            const roomUp = Math.max(0, dialogRect.top - hostRect.top - minEdge);
            const shift = Math.min(overflow, roomUp);
            if (shift > 0) {
                this.$dialog.style.marginTop = (-shift) + 'px';
            }
        };

        requestAnimationFrame(lift);
    }

    _escapeHtml(text) {
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    _collectSearchItems() {
        const skip = { text: true, image: true, canvas: true };
        const out = [];
        const walk = (node) => {
            if (!node) return;
            if (Array.isArray(node.controllers)) {
                for (const controller of node.controllers) {
                    if (!controller || skip[controller._type]) continue;
                    if (controller._name == null || controller._name === '') continue;
                    out.push({ kind: 'controller', item: controller });
                }
            }
            if (Array.isArray(node.folders)) {
                for (const folder of node.folders) {
                    if (folder && folder._name != null && folder._name !== '') {
                        out.push({ kind: 'folder', item: folder });
                    }
                    walk(folder);
                }
            }
        };
        walk(this.gui);
        return out;
    }

    _getCompletion() {
        const typed = this.$input ? this.$input.value : '';
        if (!typed || !this._results.length) {
            return { typed, suffix: '' };
        }
        const entry = this._results[this._selectedIndex] || this._results[0];
        const target = entry.item;
        const lowerTyped = typed.toLowerCase();

        const tryPrefix = (text) => {
            if (!text) return '';
            const lower = text.toLowerCase();
            if (lower.startsWith(lowerTyped)) return text.slice(typed.length);
            const parts = String(text)
                .replace(/([a-z\d])([A-Z])/g, '$1 $2')
                .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
                .replace(/[_\-.]+/g, ' ')
                .split(/\s+/)
                .filter(Boolean);
            for (const part of parts) {
                if (part.toLowerCase().startsWith(lowerTyped)) {
                    return part.slice(typed.length);
                }
            }
            return '';
        };

        const name = target._name != null ? String(target._name) : '';
        const nameSuffix = tryPrefix(name);
        if (nameSuffix) return { typed, suffix: nameSuffix };

        if (entry.kind === 'controller') {
            const key = target._propertyKey != null ? String(target._propertyKey) : '';
            const keySuffix = tryPrefix(key);
            if (keySuffix) return { typed, suffix: keySuffix };
        }

        return { typed, suffix: '' };
    }

    _updateResults() {
        const raw = this.$input ? this.$input.value : '';
        const variants = SearchOverlay.queryVariants(raw);
        if (!variants.length) {
            this._results = [];
            this._selectedIndex = 0;
            this._renderSuggestions();
            return;
        }

        const scored = [];
        for (const entry of this._collectSearchItems()) {
            const { kind, item } = entry;
            const texts = [];
            if (item._name) {
                texts.push(String(item._name));
                for (const token of SearchOverlay.tokens(item._name)) texts.push(token);
            }
            if (kind === 'controller' && item._propertyKey) {
                texts.push(String(item._propertyKey));
                for (const token of SearchOverlay.tokens(item._propertyKey)) texts.push(token);
            }
            let best = Infinity;
            for (const variant of variants) {
                for (const text of texts) {
                    const score = SearchOverlay.scoreMatch(variant, text);
                    if (score < best) best = score;
                }
            }
            if (best !== Infinity) {
                // Prefer folders slightly when the score ties with a controller.
                scored.push({ kind, item, score: kind === 'folder' ? best - 0.05 : best });
            }
        }

        scored.sort((a, b) => {
            if (a.score !== b.score) return a.score - b.score;
            if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
            const an = String(a.item._name || '');
            const bn = String(b.item._name || '');
            return an.localeCompare(bn);
        });

        this._results = scored.slice(0, 5);
        this._selectedIndex = 0;
        this._renderSuggestions();
    }

    /**
     * Structural path, e.g. World/Environment or World/Environment/environmentIndex
     * @param {{ kind: string, item: Controller|Folder }} entry
     * @returns {string}
     */
    _entryPath(entry) {
        const parts = [];
        let node = entry.kind === 'folder' ? entry.item.parent : entry.item.parent;
        while (node) {
            if (node instanceof Folder && node._name) {
                parts.unshift(String(node._name));
            }
            node = node.parent;
        }
        if (entry.kind === 'folder') {
            if (entry.item._name) parts.push(String(entry.item._name));
        } else {
            const leaf = entry.item._propertyKey != null && entry.item._propertyKey !== ''
                ? String(entry.item._propertyKey)
                : (entry.item._name != null ? String(entry.item._name) : '');
            if (leaf) parts.push(leaf);
        }
        return parts.join('/');
    }

    _syncSelection() {
        if (!this.$suggestions) return;
        const items = this.$suggestions.querySelectorAll('.suggestion');
        items.forEach((li, index) => {
            const selected = index === this._selectedIndex;
            li.classList.toggle('_selected', selected);
            li.setAttribute('aria-selected', selected ? 'true' : 'false');
        });
        // Ghost completion follows the selected suggestion.
        const { typed, suffix } = this._getCompletion();
        if (suffix) {
            this.$ghost.innerHTML =
                `<span class="mirror">${this._escapeHtml(typed)}</span>` +
                `<span class="suffix">${this._escapeHtml(suffix)}</span>`;
        } else if (this.$ghost) {
            this.$ghost.innerHTML = '';
        }
    }

    _renderSuggestions() {
        if (!this.$suggestions || !this.$ghost) return;

        const { typed, suffix } = this._getCompletion();
        if (suffix) {
            this.$ghost.innerHTML =
                `<span class="mirror">${this._escapeHtml(typed)}</span>` +
                `<span class="suffix">${this._escapeHtml(suffix)}</span>`;
        } else {
            this.$ghost.innerHTML = '';
        }

        const el = this.$suggestions;
        const fromH = el.getBoundingClientRect().height;

        el.innerHTML = '';
        this._results.forEach((entry, index) => {
            const li = document.createElement('li');
            li.classList.add('suggestion');
            if (entry.kind === 'folder') li.classList.add('_folder');
            if (index === this._selectedIndex) li.classList.add('_selected');
            li.dataset.index = String(index);
            li.setAttribute('role', 'option');
            li.setAttribute('aria-selected', index === this._selectedIndex ? 'true' : 'false');

            const label = document.createElement('span');
            label.classList.add('suggestion-label');
            label.textContent = entry.item._name || '';
            li.appendChild(label);

            if (entry.kind === 'folder') {
                const badge = document.createElement('span');
                badge.classList.add('suggestion-badge');
                badge.textContent = 'Folder';
                li.appendChild(badge);
            }

            const path = this._entryPath(entry);
            const name = entry.item._name || '';
            if (path && path !== name) {
                const pathEl = document.createElement('span');
                pathEl.classList.add('suggestion-path');
                pathEl.textContent = path;
                li.appendChild(pathEl);
            }

            el.appendChild(li);
        });

        const has = this._results.length > 0;
        el.classList.toggle('_visible', has);

        el.style.transition = 'none';
        el.style.height = 'auto';
        const toH = has ? el.scrollHeight : 0;
        el.style.height = fromH + 'px';
        void el.offsetHeight;
        el.style.transition = '';
        el.style.height = toH + 'px';

        // After suggestions grow, re-fit above the keyboard.
        this._fitDialog();
        if (has) {
            el.addEventListener('transitionend', () => this._fitDialog(), { once: true });
        }
    }

    _scrollTargetToCenter(target) {
        const el = target && (target.$title || target.$el);
        const scroller = this.gui.$children;
        if (!el || !scroller || !scroller.contains(el)) return;

        const elRect = el.getBoundingClientRect();
        const scrollerRect = scroller.getBoundingClientRect();
        const elTop = elRect.top - scrollerRect.top + scroller.scrollTop;
        const targetTop = elTop + el.offsetHeight * 0.5 - scroller.clientHeight * 0.5;
        const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        scroller.scrollTo({
            top: Math.max(0, Math.min(maxScroll, targetTop)),
            behavior: 'smooth',
        });
    }

    _goTo(entry) {
        this.close();
        if (!entry || !entry.item) return;

        const target = entry.item;
        let expandWaitMs = 0;

        // Expand ancestors (and the folder itself when selecting a folder).
        let node = entry.kind === 'folder' ? target : target.parent;
        while (node) {
            const wasClosed = !!node._closed;
            if (node instanceof Folder) {
                if (typeof node.expand === 'function') node.expand();
                else if (typeof node.open === 'function') node.open();
            } else if (typeof node.expand === 'function') {
                node.expand();
            } else if (typeof node.open === 'function') {
                node.open();
            }
            if (wasClosed && node.$children) {
                // Slide duration scales with the expanded height; wait for the slowest one
                const height = node.$children.__slideController?.fullHeight || 0;
                expandWaitMs = Math.max(expandWaitMs, Effects.slideDurationForHeight(height));
            }
            node = node.parent;
        }

        const delay = expandWaitMs > 0 ? expandWaitMs + 30 : 40;
        requestAnimationFrame(() => {
            setTimeout(() => {
                if (!target.$el) return;
                this._scrollTargetToCenter(target);
                if (typeof target.highlight === 'function') target.highlight();
            }, delay);
        });
    }

    open() {
        this._mount();

        if (this.gui._theme === 'light') {
            this.$host.classList.add('_theme-light');
        } else {
            this.$host.classList.remove('_theme-light');
        }

        this._open = true;
        this._results = [];
        this._selectedIndex = 0;
        this.$input.value = '';
        if (this.$ghost) this.$ghost.innerHTML = '';
        if (this.$suggestions) {
            this.$suggestions.innerHTML = '';
            this.$suggestions.classList.remove('_visible');
            this.$suggestions.style.height = '0px';
        }

        document.addEventListener('keydown', this._onKeyDown, true);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', this._onViewportChange);
            window.visualViewport.addEventListener('scroll', this._onViewportChange);
        }
        this._syncViewport();

        this.$host.classList.remove('_open', '_closing');
        this.$backdropScrim.style.opacity = '0';
        void this.$host.offsetWidth;
        requestAnimationFrame(() => {
            this.$host.classList.add('_open');
            this.$backdropScrim.style.opacity = '1';
            this.$input.focus({ preventScroll: true });
            this._syncViewport();
        });
    }

    close() {
        if (!this._open) return;
        this._open = false;
        this.$host.classList.remove('_open');
        this.$host.classList.add('_closing');
        this.$backdropScrim.style.opacity = '0';
        document.removeEventListener('keydown', this._onKeyDown, true);
        if (window.visualViewport) {
            window.visualViewport.removeEventListener('resize', this._onViewportChange);
            window.visualViewport.removeEventListener('scroll', this._onViewportChange);
        }
        this._syncViewport();
        this.$input.blur();

        // Drop from the DOM after exit animation.
        if (this._unmountTimer) clearTimeout(this._unmountTimer);
        this._unmountTimer = setTimeout(() => {
            this._unmountTimer = null;
            this.$host.classList.remove('_closing');
            this._unmount();
        }, 260);
    }

    destroy() {
        this.close();
        if (this._unmountTimer) {
            clearTimeout(this._unmountTimer);
            this._unmountTimer = null;
        }
        this._unmount();
    }
}

// --- Controller ---
/**
 * Brief accent flash + spinning icon on a reset button (same feedback as copy).
 * @param {HTMLElement|null} btn
 */
function flashResetButton(btn) {
    if (!btn) return;
    btn.classList.remove('_resetting');
    void btn.offsetWidth; // restart the spin on repeated clicks
    btn.classList.add('_resetting');
    clearTimeout(btn._resettingTimer);
    btn._resettingTimer = setTimeout(() => {
        btn.classList.remove('_resetting');
        btn._resettingTimer = null;
    }, 900);
}

/**
 * Base controller for GUI controls.
 */
class Controller {
    /**
     * @param {Folder|DHGui} parent - Parent folder or panel
     * @param {string} name - Controller name/label
     * @param {*} value - Initial value
     * @param {string} type - Controller type id
     */
    constructor(parent, name, value, type) {
        this.parent = parent;
        this._name = name;
        this._value = value;
        this._initialValue = value; // Store initial value for reset
        this._type = type;
        this._hidden = false;
        this._locked = false;
        this._mark = 0;
        this._onChange = null;
        this._min = undefined;
        this._max = undefined;
        this._propertyKey = null;

        this.$el = document.createElement('div');
        this.$el.classList.add('controller');
        this.$el.classList.add(`_${type}`);

        this.$name = document.createElement('div');
        this.$name.classList.add('controller-name');

        this.$mark = document.createElement('span');
        this.$mark.classList.add('controller-mark');
        this.$mark.hidden = true;
        this.$mark.setAttribute('aria-hidden', 'true');

        this.$nameText = document.createElement('span');
        this.$nameText.classList.add('controller-name-text');
        this.$nameText.textContent = name;

        this.$name.appendChild(this.$mark);
        this.$name.appendChild(this.$nameText);

        this.$widget = document.createElement('div');
        this.$widget.classList.add('controller-widget');

        this.$el.appendChild(this.$name);
        this.$el.appendChild(this.$widget);

        this.parent.controllers.push(this);
        this.parent.$children.appendChild(this.$el);

        // Start-up restore: the root panel applies a stored value once the
        // controller is fully built (microtask) and local saving is enabled.
        const root = this.parent && this.parent.root;
        if (root && typeof root._registerLocalController === 'function') {
            root._registerLocalController(this);
        }
    }

    /**
     * Gets or sets the controller name/label
     * @param {string} [value] - New name
     * @returns {string|Controller} - Current name, or this for chaining when setting
     */
    name(value) {
        if (value !== undefined) {
            this._name = value;
            this.$nameText.textContent = value;
            return this;
        }
        return this._name;
    }

    /**
     * Gets or sets the native title tooltip on the controller element
     * @param {string|null} [text] - Tooltip text; empty or null clears it
     * @returns {string|Controller} - Current title, or this for chaining when setting
     */
    title(text) {
        if (text !== undefined) {
            if (text === '' || text === null) {
                this.$el.removeAttribute('title');
            } else {
                this.$el.setAttribute('title', String(text));
            }
            return this;
        }
        return this.$el.getAttribute('title') || '';
    }

    /**
     * Gets or sets the controller value
     * @param {*} [value] - New value
     * @returns {*|Controller} - Current value, or this for chaining when setting
     */
    value(value) {
        if (value !== undefined) {
            this._value = value;
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return this._value;
    }

    /**
     * Gets or sets the minimum value (for ranged controllers)
     * @param {number} [value] - New minimum
     * @returns {number|Controller|undefined} - Current min, or this for chaining when setting
     */
    min(value) {
        if (value !== undefined) {
            this._min = value;
            return this;
        }
        return this._min;
    }

    /**
     * Gets or sets the maximum value (for ranged controllers)
     * @param {number} [value] - New maximum
     * @returns {number|Controller|undefined} - Current max, or this for chaining when setting
     */
    max(value) {
        if (value !== undefined) {
            this._max = value;
            return this;
        }
        return this._max;
    }

    /**
     * Sets the change handler called when the value updates
     * @param {Function} handler - Called with the new value
     * @returns {Controller} - Returns this for chaining
     */
    onChange(handler) {
        this._onChange = handler;
        return this;
    }

    _callOnChange() {
        if (this._onChange) {
            this._onChange.call(this, this._value);
        }
        // Auto-save: let the root panel persist the change when local saving is on.
        const root = this.parent && this.parent.root;
        if (root && typeof root._scheduleLocalSave === 'function') {
            root._scheduleLocalSave();
        }
    }

    /**
     * Gets or sets the bound property key used by search (e.g. mapWidthAndHeight)
     * @param {string} [key]
     * @returns {string|Controller|undefined}
     */
    propertyKey(key) {
        if (key !== undefined) {
            this._propertyKey = key == null ? null : String(key);
            return this;
        }
        return this._propertyKey;
    }

    /**
     * Briefly flashes a highlight around the controller (3 pulses)
     * @returns {Controller}
     */
    highlight() {
        if (!this.$el) return this;
        this.$el.classList.remove('_highlight');
        // Retrigger animation
        void this.$el.offsetWidth;
        this.$el.classList.add('_highlight');
        if (this._highlightTimer) clearTimeout(this._highlightTimer);
        this._highlightTimer = setTimeout(() => {
            this.$el.classList.remove('_highlight');
            this._highlightTimer = null;
        }, 1500);
        return this;
    }

    /**
     * Gets or sets a status mark shown as an icon left of the name.
     * Use DHGui.NONE / NEW / EXPERIMENTAL / ESSENTIAL / DANGEROUS.
     * @param {number} [mark]
     * @returns {number|Controller}
     */
    markAs(mark) {
        if (mark === undefined) return this._mark;
        const next = Number(mark);
        this._mark = Number.isFinite(next) && next > 0 ? Math.floor(next) : 0;
        this._updateMarkDisplay();
        return this;
    }

    _updateMarkDisplay() {
        for (const cls of CONTROLLER_MARK_CLASSES) {
            this.$el.classList.remove(cls);
        }
        const meta = CONTROLLER_MARKS[this._mark] || CONTROLLER_MARKS[0];
        if (!meta || !meta.icon) {
            this.$mark.hidden = true;
            this.$mark.innerHTML = '';
            this.$mark.removeAttribute('title');
            return;
        }
        if (meta.className) this.$el.classList.add(meta.className);
        this.$mark.hidden = false;
        this.$mark.innerHTML = meta.icon;
        this.$mark.title = meta.title || '';
    }

    /**
     * Locks the controller: dimmed and non-interactive.
     * @returns {Controller}
     */
    lock() {
        this._locked = true;
        this.$el.classList.add('_locked');
        this.$el.setAttribute('aria-disabled', 'true');
        return this;
    }

    /**
     * Unlocks the controller.
     * @returns {Controller}
     */
    unlock() {
        this._locked = false;
        this.$el.classList.remove('_locked');
        this.$el.removeAttribute('aria-disabled');
        return this;
    }

    /**
     * Gets or sets the locked state.
     * @param {boolean} [value]
     * @returns {boolean|Controller}
     */
    locked(value) {
        if (value === undefined) return this._locked;
        return value ? this.lock() : this.unlock();
    }

    /**
     * Puts a canvas control into a wrapper with a small reset button in its top-right
     * corner, so the value can be returned to its initial one in a single click.
     * @param {HTMLCanvasElement} canvas
     */
    _wrapCanvasWithReset(canvas) {
        const wrap = document.createElement('div');
        wrap.classList.add('pad-wrap');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.classList.add('pad-reset');
        btn.tabIndex = -1;
        btn.title = 'Reset';
        btn.setAttribute('aria-label', 'Reset');
        btn.innerHTML = ICON_RESET;
        // Keep the press away from the panel scroll-drag and the canvas drag handlers
        btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });
        btn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.reset();
            flashResetButton(btn);
        });

        wrap.appendChild(canvas);
        wrap.appendChild(btn);
        this.$widget.appendChild(wrap);
        this.$resetBtn = btn;
    }

    /**
     * Shows the controller
     * @returns {Controller} - Returns this for chaining
     */
    show() {
        this._hidden = false;
        this.$el.style.display = '';
        return this;
    }

    /**
     * Hides the controller
     * @returns {Controller} - Returns this for chaining
     */
    hide() {
        this._hidden = true;
        this.$el.style.display = 'none';
        return this;
    }

    /**
     * Removes the controller from its parent and the DOM
     */
    destroy() {
        const index = this.parent.controllers.indexOf(this);
        if (index > -1) {
            this.parent.controllers.splice(index, 1);
        }
        if (this.$el.parentNode) {
            this.$el.parentNode.removeChild(this.$el);
        }
    }

    /**
     * Updates the visual display (override in subclasses)
     */
    updateDisplay() {
        // Override in subclasses
    }

    /**
     * Resets the controller to its initial value
     * @returns {Controller} - Returns this for chaining
     */
    reset() {
        // Add transition for smooth reset animation (faster)
        if (this.$sliderFill) {
            this.$sliderFill.style.transition = 'width 0.15s ease-out';
        }
        this.value(this._initialValue);
        // Remove transition after animation
        if (this.$sliderFill) {
            setTimeout(() => {
                this.$sliderFill.style.transition = '';
            }, 150);
        }
        return this;
    }
}

// --- IntController ---
class IntController extends Controller {
    constructor(parent, name, value = 0, min, max) {
        super(parent, name, value, 'int');
        this._min = min;
        this._max = max;

        // Create slider (track with fill)
        this.$sliderTrack = document.createElement('div');
        this.$sliderTrack.classList.add('slider-track');

        this.$sliderFill = document.createElement('div');
        this.$sliderFill.classList.add('slider-fill');

        // Create value display
        this.$valueDisplay = document.createElement('div');
        this.$valueDisplay.classList.add('slider-value');
        this.$valueDisplay.textContent = value;

        this.$sliderTrack.appendChild(this.$sliderFill);
        this.$sliderTrack.appendChild(this.$valueDisplay);

        // Create input button (to open input)
        this.$inputButton = document.createElement('button');
        this.$inputButton.classList.add('slider-input-button');
        this.$inputButton.textContent = '✎';
        this.$inputButton.title = 'Edit value';
        this.$inputButton.tabIndex = -1;
        this.$inputButton.addEventListener('click', (e) => {
            e.stopPropagation();

            // Close previous active input if exists
            if (this.root && this.root.activeInput && this.root.activeInput !== this.$input) {
                this.root.activeInput.style.display = 'none';
                // Find controller for previous input and restore its UI
                const prevController = this.root.controllers.find(c => c.$input === this.root.activeInput);
                if (prevController) {
                    if (prevController.$sliderTrack) {
                        prevController.$sliderTrack.style.display = '';
                    }
                    if (prevController.$inputButton) {
                        prevController.$inputButton.style.display = '';
                    }
                }
                this.root.activeInput.blur();
            }

            this.$sliderTrack.style.display = 'none';
            this.$inputButton.style.display = 'none';
            this.$input.style.display = 'block';
            if (this.root) {
                this.root.activeInput = this.$input; // Register as active input
            }
            this.$input.focus();
            this.$input.select();
        });

        // Create input (hidden by default, shown on button click)
        this.$input = document.createElement('input');
        this.$input.type = 'number';
        this.$input.step = '1';
        this.$input.classList.add('slider-input');
        this.$input.style.display = 'none';
        this.$input.tabIndex = -1;
        if (min !== undefined) this.$input.min = min;
        if (max !== undefined) this.$input.max = max;
        this.$input.value = value;

        this.$input.addEventListener('input', () => {
            const raw = String(this.$input.value ?? '').trim();
            // Allow clearing / partial int edits without snapping back.
            if (raw === '' || raw === '-' || raw === '+') return;
            let val = parseInt(raw, 10);
            if (!Number.isFinite(val)) return;
            if (this._min !== undefined) val = Math.max(val, this._min);
            if (this._max !== undefined) val = Math.min(val, this._max);
            if (val === this._value) return;
            this._value = val;
            this._callOnChange();
            if (this._min !== undefined && this._max !== undefined && this.$sliderFill) {
                const range = this._max - this._min;
                const percentage = range > 0 ? ((this._value - this._min) / range) * 100 : 0;
                this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage)) + '%';
            }
        });

        this.$input.addEventListener('keydown', (e) => {
            e.stopPropagation(); // Stop event bubbling when input is focused
            if (e.key === 'Enter') {
                e.preventDefault();
                this.$input.blur();
            }
        });

        this.$input.addEventListener('keyup', (e) => {
            e.stopPropagation(); // Stop event bubbling when input is focused
        });

        this.$input.addEventListener('blur', () => {
            let val = parseInt(String(this.$input.value ?? '').trim(), 10);
            if (!Number.isFinite(val)) val = this._value;
            if (this._min !== undefined) val = Math.max(val, this._min);
            if (this._max !== undefined) val = Math.min(val, this._max);
            this.value(val);
            this.$input.style.display = 'none';
            this.$sliderTrack.style.display = '';
            this.$inputButton.style.display = '';
            // Clear active input if this was the active one
            if (this.root && this.root.activeInput === this.$input) {
                this.root.activeInput = null;
            }
        });

        // Setup slider drag
        this._setupSlider();

        this.$widget.appendChild(this.$sliderTrack);
        this.$widget.appendChild(this.$inputButton);
        this.$widget.appendChild(this.$input);
        this.updateDisplay();
    }

    _setupSlider() {
        let isDragging = false;
        let hasMoved = false;
        let startX, startValue;
        let fineMode = false;
        const dragThreshold = 3; // Minimum movement to consider it a drag

        const startDrag = (e) => {
            e.stopPropagation();
            isDragging = true;
            hasMoved = false;
            const { x: clientX } = Utils.getPointerClient(e);
            startX = clientX;
            startValue = this._value;
            fineMode = !!e.shiftKey;

            this.$sliderFill.style.transition = 'none';

            if (!fineMode && this._min !== undefined && this._max !== undefined) {
                const rect = this.$sliderTrack.getBoundingClientRect();
                const clickX = clientX - rect.left;
                const trackWidth = Math.max(1, rect.width);
                const percentage = Math.max(0, Math.min(1, clickX / trackWidth));
                this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage * 100)) + '%';

                let newValue = Math.round(this._min + percentage * (this._max - this._min));
                newValue = Math.max(this._min, Math.min(this._max, newValue));
                this.value(newValue);
                startValue = newValue;
            }

            document.addEventListener('mousemove', drag);
            document.addEventListener('touchmove', drag, { passive: false });
            document.addEventListener('mouseup', stopDrag);
            document.addEventListener('touchend', stopDrag);
            document.addEventListener('touchcancel', stopDrag);

            e.preventDefault();
        };

        const drag = (e) => {
            if (!isDragging) return;

            const { x: clientX } = Utils.getPointerClient(e);
            const shift = !!e.shiftKey;
            if (shift !== fineMode) {
                fineMode = shift;
                startX = clientX;
                startValue = this._value;
            }

            if (fineMode) {
                const deltaX = clientX - startX;
                if (Math.abs(deltaX) > dragThreshold) hasMoved = true;
                const steps = Math.round(deltaX / SLIDER_FINE_PX_PER_STEP);
                let newValue = Math.round(startValue + steps);
                if (this._min !== undefined) newValue = Math.max(newValue, this._min);
                if (this._max !== undefined) newValue = Math.min(newValue, this._max);
                this.value(newValue);
            } else {
                hasMoved = true;
                const rect = this.$sliderTrack.getBoundingClientRect();
                const clickX = clientX - rect.left;
                const trackWidth = Math.max(1, rect.width);
                const percentage = Math.max(0, Math.min(1, clickX / trackWidth));
                const min = this._min !== undefined ? this._min : -100;
                const max = this._max !== undefined ? this._max : 100;
                let newValue = Math.round(min + percentage * (max - min));
                if (this._min !== undefined) newValue = Math.max(newValue, this._min);
                if (this._max !== undefined) newValue = Math.min(newValue, this._max);
                this.value(newValue);
            }

            e.preventDefault();
        };

        const stopDrag = (e) => {
            if (isDragging) {
                isDragging = false;
                fineMode = false;
                if (!hasMoved && this.$sliderFill) {
                    this.$sliderFill.style.transition = '';
                    this.updateDisplay();
                }
                if (hasMoved && e) {
                    e.preventDefault();
                    e.stopPropagation();
                    setTimeout(() => {
                        hasMoved = false;
                    }, 100);
                } else {
                    hasMoved = false;
                }

                document.removeEventListener('mousemove', drag);
                document.removeEventListener('touchmove', drag);
                document.removeEventListener('mouseup', stopDrag);
                document.removeEventListener('touchend', stopDrag);
                document.removeEventListener('touchcancel', stopDrag);
            }
        };

        this.$sliderTrack.addEventListener('mousedown', startDrag);
        this.$sliderTrack.addEventListener('touchstart', startDrag, { passive: false });
    }

    updateDisplay() {
        if (this._min !== undefined && this._max !== undefined) {
            const min = this._min;
            const max = this._max;
            const range = max - min;
            const percentage = range > 0 ? ((this._value - min) / range) * 100 : 0;
            // Don't add transition here - it's handled in reset() and removed in startDrag()
            this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage)) + '%';
        }
        const editing =
            this.$input &&
            this.$input.style.display !== 'none' &&
            document.activeElement === this.$input;
        if (!editing) {
            this.$input.value = this._value;
        }

        // Update value display if it exists
        if (this.$valueDisplay) {
            if (this.constructor.name === 'IntController') {
                this.$valueDisplay.textContent = this._value;
            } else {
                this.$valueDisplay.textContent = this._value.toFixed(this._decimals || 2);
            }
        }
    }
}

// --- FloatController ---
class FloatController extends Controller {
    constructor(parent, name, value = 0, min, max) {
        super(parent, name, value, 'float');
        this._min = min;
        this._max = max;
        this._decimals = 2;
        this._step = 0.01;

        // Create slider (track with fill)
        this.$sliderTrack = document.createElement('div');
        this.$sliderTrack.classList.add('slider-track');

        this.$sliderFill = document.createElement('div');
        this.$sliderFill.classList.add('slider-fill');

        // Create value display
        this.$valueDisplay = document.createElement('div');
        this.$valueDisplay.classList.add('slider-value');
        this.$valueDisplay.textContent = value.toFixed(this._decimals);

        this.$sliderTrack.appendChild(this.$sliderFill);
        this.$sliderTrack.appendChild(this.$valueDisplay);

        // Create input button (to open input)
        this.$inputButton = document.createElement('button');
        this.$inputButton.classList.add('slider-input-button');
        this.$inputButton.textContent = '✎';
        this.$inputButton.title = 'Edit value';
        this.$inputButton.tabIndex = -1;
        this.$inputButton.addEventListener('click', (e) => {
            e.stopPropagation();

            // Close previous active input if exists
            if (this.root && this.root.activeInput && this.root.activeInput !== this.$input) {
                this.root.activeInput.style.display = 'none';
                // Find controller for previous input and restore its UI
                const prevController = this.root.controllers.find(c => c.$input === this.root.activeInput);
                if (prevController) {
                    if (prevController.$sliderTrack) {
                        prevController.$sliderTrack.style.display = '';
                    }
                    if (prevController.$inputButton) {
                        prevController.$inputButton.style.display = '';
                    }
                }
                this.root.activeInput.blur();
            }

            this.$sliderTrack.style.display = 'none';
            this.$inputButton.style.display = 'none';
            this.$input.style.display = 'block';
            if (this.root) {
                this.root.activeInput = this.$input; // Register as active input
            }
            this.$input.focus();
            this.$input.select();
        });

        // Create input (hidden by default, shown on button click)
        this.$input = document.createElement('input');
        this.$input.type = 'number';
        this.$input.step = '0.01';
        this.$input.tabIndex = -1;
        this.$input.classList.add('slider-input');
        this.$input.style.display = 'none';
        if (min !== undefined) this.$input.min = min;
        if (max !== undefined) this.$input.max = max;
        this.$input.value = value;

        this.$input.addEventListener('input', () => {
            // Don't reformat while typing — empty / "0." / "-" must stay editable.
            const raw = this.$input.value;
            if (!FloatController._isCompleteFloat(raw)) return;
            let val = parseFloat(String(raw).replace(',', '.'));
            if (!Number.isFinite(val)) return;
            if (this._min !== undefined) val = Math.max(val, this._min);
            if (this._max !== undefined) val = Math.min(val, this._max);
            if (val === this._value) {
                this._syncSliderFill();
                return;
            }
            this._value = val;
            this._callOnChange();
            this._syncSliderFill();
        });

        this.$input.addEventListener('keydown', (e) => {
            e.stopPropagation(); // Stop event bubbling when input is focused
            if (e.key === 'Enter') {
                e.preventDefault();
                this.$input.blur();
            }
        });

        this.$input.addEventListener('keyup', (e) => {
            e.stopPropagation(); // Stop event bubbling when input is focused
        });

        this.$input.addEventListener('blur', () => {
            this._commitFloatInput();
            this.$input.style.display = 'none';
            this.$sliderTrack.style.display = '';
            this.$inputButton.style.display = '';
            // Clear active input if this was the active one
            if (this.root && this.root.activeInput === this.$input) {
                this.root.activeInput = null;
            }
        });

        // Setup slider drag
        this._setupSlider();

        this.$widget.appendChild(this.$sliderTrack);
        this.$widget.appendChild(this.$inputButton);
        this.$widget.appendChild(this.$input);
        this.updateDisplay();
    }

    /**
     * True when the field is a complete float (not empty / "-" / "0." mid-edit).
     * @param {string} raw
     */
    static _isCompleteFloat(raw) {
        const s = String(raw ?? '').trim().replace(',', '.');
        if (s === '' || s === '-' || s === '+' || s === '.' || s === '-.' || s === '+.') {
            return false;
        }
        // Trailing decimal while typing: "0." / "-12."
        if (/^[+-]?\d+\.$/.test(s)) return false;
        return Number.isFinite(parseFloat(s));
    }

    _commitFloatInput() {
        const raw = String(this.$input.value ?? '').trim().replace(',', '.');
        let val = parseFloat(raw);
        if (!Number.isFinite(val)) val = this._value;
        if (this._min !== undefined) val = Math.max(val, this._min);
        if (this._max !== undefined) val = Math.min(val, this._max);
        this.value(val);
    }

    _syncSliderFill() {
        if (this._min === undefined || this._max === undefined || !this.$sliderFill) return;
        const range = this._max - this._min;
        const percentage = range > 0 ? ((this._value - this._min) / range) * 100 : 0;
        this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage)) + '%';
    }

    /**
     * Display / input precision (also sets number-input step to 10^-n).
     * @param {number} [value] - Digits after decimal (e.g. 3 → thousandths)
     * @returns {number|FloatController}
     */
    decimals(value) {
        if (value !== undefined) {
            const n = Math.max(0, Math.min(10, Math.floor(Number(value))));
            this._decimals = Number.isFinite(n) ? n : 2;
            this._step = Math.pow(10, -this._decimals);
            if (this.$input) this.$input.step = String(this._step);
            this.updateDisplay();
            return this;
        }
        return this._decimals;
    }

    /**
     * Number-input / nudge step. Defaults to 10^-decimals.
     * @param {number} [value]
     * @returns {number|FloatController}
     */
    step(value) {
        if (value !== undefined) {
            const s = Number(value);
            if (Number.isFinite(s) && s > 0) {
                this._step = s;
                if (this.$input) this.$input.step = String(s);
            }
            return this;
        }
        return this._step ?? Math.pow(10, -(this._decimals || 2));
    }

    _setupSlider() {
        let isDragging = false;
        let hasMoved = false;
        let startX, startValue;
        let fineMode = false;
        const dragThreshold = 3; // Minimum movement to consider it a drag

        const applyFineDrag = (clientX) => {
            const step =
                typeof this.step === 'function'
                    ? this.step()
                    : this._step || Math.pow(10, -(this._decimals || 2));
            const deltaX = clientX - startX;
            if (Math.abs(deltaX) > dragThreshold) hasMoved = true;
            const steps = Math.round(deltaX / SLIDER_FINE_PX_PER_STEP);
            let newValue = startValue + steps * step;
            const decimals = this._decimals ?? 2;
            newValue = Number(newValue.toFixed(decimals));
            if (this._min !== undefined) newValue = Math.max(newValue, this._min);
            if (this._max !== undefined) newValue = Math.min(newValue, this._max);
            this.value(newValue);
        };

        const applyNormalDrag = (clientX) => {
            const deltaX = clientX - startX;
            if (Math.abs(deltaX) > dragThreshold) hasMoved = true;

            const rect = this.$sliderTrack.getBoundingClientRect();
            const trackWidth = Math.max(1, rect.width);
            const min = this._min !== undefined ? this._min : -100;
            const max = this._max !== undefined ? this._max : 100;
            const range = max - min;
            let newValue = startValue + (deltaX / trackWidth) * range;
            if (this._min !== undefined) newValue = Math.max(newValue, this._min);
            if (this._max !== undefined) newValue = Math.min(newValue, this._max);
            this.value(newValue);
        };

        const startDrag = (e) => {
            e.stopPropagation();
            isDragging = true;
            hasMoved = false;
            const { x: clientX } = Utils.getPointerClient(e);
            startX = clientX;
            startValue = this._value;
            fineMode = !!e.shiftKey;

            this.$sliderFill.style.transition = 'none';

            // Shift+click: keep current value and fine-nudge from here.
            // Normal click: jump fill/value to pointer on the track.
            if (!fineMode && this._min !== undefined && this._max !== undefined) {
                const rect = this.$sliderTrack.getBoundingClientRect();
                const clickX = clientX - rect.left;
                const trackWidth = Math.max(1, rect.width);
                const percentage = Math.max(0, Math.min(1, clickX / trackWidth));
                this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage * 100)) + '%';

                const range = this._max - this._min;
                let newValue = this._min + percentage * range;
                newValue = Math.max(this._min, Math.min(this._max, newValue));
                this.value(newValue);
                startValue = newValue;
            }

            document.addEventListener('mousemove', drag);
            document.addEventListener('touchmove', drag, { passive: false });
            document.addEventListener('mouseup', stopDrag);
            document.addEventListener('touchend', stopDrag);
            document.addEventListener('touchcancel', stopDrag);

            e.preventDefault();
        };

        const drag = (e) => {
            if (!isDragging) return;

            const { x: clientX } = Utils.getPointerClient(e);
            const shift = !!e.shiftKey;
            if (shift !== fineMode) {
                fineMode = shift;
                startX = clientX;
                startValue = this._value;
            }

            if (fineMode) applyFineDrag(clientX);
            else applyNormalDrag(clientX);

            e.preventDefault();
        };

        const stopDrag = (e) => {
            if (isDragging) {
                isDragging = false;
                fineMode = false;
                if (!hasMoved && this.$sliderFill) {
                    this.$sliderFill.style.transition = '';
                    this.updateDisplay();
                }
                if (hasMoved && e) {
                    e.preventDefault();
                    e.stopPropagation();
                    setTimeout(() => {
                        hasMoved = false;
                    }, 100);
                } else {
                    hasMoved = false;
                }

                document.removeEventListener('mousemove', drag);
                document.removeEventListener('touchmove', drag);
                document.removeEventListener('mouseup', stopDrag);
                document.removeEventListener('touchend', stopDrag);
                document.removeEventListener('touchcancel', stopDrag);
            }
        };

        this.$sliderTrack.addEventListener('mousedown', startDrag);
        this.$sliderTrack.addEventListener('touchstart', startDrag, { passive: false });
    }

    updateDisplay() {
        this._syncSliderFill();
        // Never rewrite the text field while the user is editing it.
        const editing =
            this.$input &&
            this.$input.style.display !== 'none' &&
            document.activeElement === this.$input;
        if (!editing) {
            this.$input.value = this._value.toFixed(this._decimals);
        }

        // Update value display if it exists
        if (this.$valueDisplay) {
            this.$valueDisplay.textContent = this._value.toFixed(this._decimals);
        }
    }
}

// --- ColorController ---
class ColorController extends Controller {
    constructor(parent, name, value = '#ffffff') {
        super(parent, name, value, 'color');
        this._textEditing = false;

        this.$input = document.createElement('input');
        this.$input.type = 'color';
        this.$input.value = this._hexToColor(value);
        this.$input.tabIndex = -1;

        this.$text = document.createElement('input');
        this.$text.type = 'text';
        this.$text.value = this._hexToColor(value).toUpperCase(); // Display value in uppercase
        this.$text.tabIndex = -1;
        // No CSS color (hex, rgb()/hsl() with alpha, longest color names) needs more
        this.$text.maxLength = COLOR_TEXT_MAX_LENGTH;

        this.$display = document.createElement('div');
        this.$display.classList.add('color-display');
        this.$display.style.backgroundColor = this.$input.value;

        this.$input.addEventListener('input', () => {
            this.value(this.$input.value);
        });

        // Stop event bubbling for keyboard events on color input
        this.$input.addEventListener('keydown', (e) => {
            e.stopPropagation();
        });
        this.$input.addEventListener('keyup', (e) => {
            e.stopPropagation();
        });

        // Select all text on click so the value is easy to replace
        this.$text.addEventListener('click', () => {
            this.$text.select();
        });

        // Stop event bubbling for keyboard events on text input
        this.$text.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                e.preventDefault();
                this.$text.blur();
            }
        });
        this.$text.addEventListener('keyup', (e) => {
            e.stopPropagation();
        });

        // Hide color input when clicking outside (add listener only when text is focused).
        // The panel lives in a closed shadow root: at document level both e.target and
        // composedPath() are retargeted to the host, so use the pointer position instead.
        const hideColorInputOnOutsideClick = (e) => {
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            const x = e.clientX;
            const y = e.clientY;
            const hitsField = [this.$text, this.$display, this.$input].some((el) => {
                const r = el.getBoundingClientRect();
                return (
                    r.width > 0 &&
                    r.height > 0 &&
                    x >= r.left &&
                    x <= r.right &&
                    y >= r.top &&
                    y <= r.bottom
                );
            });
            const insideField =
                hitsField ||
                path.includes(this.$text) ||
                path.includes(this.$display) ||
                path.includes(this.$input) ||
                this.$text.contains(e.target) ||
                this.$display.contains(e.target) ||
                this.$input.contains(e.target);
            if (insideField) return;
            this.$text.blur();
            // Keyboard-activated clicks have no pointer coordinates: let them work
            if (e.detail === 0 && x === 0 && y === 0) return;
            // Prevent any action on the clicked element
            e.preventDefault();
            e.stopPropagation();
        };

        this.$text.addEventListener('focus', () => {
            // While editing, typed text is never reformatted: any CSS color is applied live
            this._textEditing = true;
            this.$text.select();
            document.addEventListener('click', hideColorInputOnOutsideClick, true);
        });

        this.$text.addEventListener('blur', () => {
            document.removeEventListener('click', hideColorInputOnOutsideClick, true);
            this._textEditing = false;
            // Commit: any CSS color becomes hex; text that is not a color falls back to black
            const hex = Utils.parseCssColor(this.$text.value);
            this.value(hex || '#000000');
        });

        this.$text.addEventListener('input', () => {
            // Accept hex, rgb()/rgba(), hsl()/hsla(), HTML color names, ...
            const hex = Utils.parseCssColor(this.$text.value);
            if (hex) {
                this.value(hex);
            }
        });

        this.$widget.appendChild(this.$display);
        this.$display.appendChild(this.$input);
        this.$widget.appendChild(this.$text);
        this.updateDisplay();
    }

    _hexToColor(value) {
        return Utils.colorToHex(value);
    }

    updateDisplay() {
        const hex = this._hexToColor(this._value);
        this.$input.value = hex;
        // Keep the user's typed text intact while the field is focused (free deletion/editing)
        if (!this._textEditing) {
            this.$text.value = hex.toUpperCase();
        }
        this.$display.style.backgroundColor = hex;
    }
}

// --- ButtonController ---
class ButtonController extends Controller {
    constructor(parent, name, callback) {
        super(parent, name, callback, 'button');

        // Make widget take full width
        this.$widget.style.width = '100%';
        this.$widget.style.flex = '1 1 100%';

        this.$button = document.createElement('button');
        this.$button.tabIndex = -1;

        // Glow element that follows the cursor (accent blue)
        this.$glow = document.createElement('span');
        this.$glow.classList.add('button-glow');
        this.$button.appendChild(this.$glow);

        const buttonText = document.createElement('span');
        buttonText.classList.add('button-text');
        buttonText.textContent = name;
        this.$button.appendChild(buttonText);

        let cachedRect = null;

        const updateGlowPosition = (e) => {
            if (!cachedRect) return;
            const x = e.clientX - cachedRect.left;
            const centerY = cachedRect.height / 2;
            this.$glow.style.left = x + 'px';
            this.$glow.style.top = centerY + 'px';
        };

        this.$button.addEventListener('mouseenter', (e) => {
            cachedRect = this.$button.getBoundingClientRect();
            this.$glow.style.opacity = '1';
            updateGlowPosition(e);
        });
        this.$button.addEventListener('mousemove', updateGlowPosition);
        this.$button.addEventListener('mouseleave', () => {
            cachedRect = null;
            this.$glow.style.opacity = '';
        });

        this.$button.addEventListener('click', (e) => {
            e.preventDefault();
            if (this._value && typeof this._value === 'function') {
                this._value();
            }
            this._callOnChange();
        });

        this.$widget.appendChild(this.$button);
    }
}

// --- SelectController ---
/**
 * Custom-styled dropdown. A transparent native <select> stays on top of the trigger:
 * touch devices keep the native picker, desktop intercepts the gesture and opens a
 * themed listbox rendered in the panel host (outside .wrapper, so it isn't clipped).
 */
class SelectController extends Controller {
    constructor(parent, name, values, selectedValue) {
        const valueArray = Array.isArray(values) ? values : Object.values(values);

        // Determine initial value: use selectedValue if provided and found, otherwise use first element
        let initialValue;
        if (selectedValue !== undefined && valueArray.includes(selectedValue)) {
            initialValue = selectedValue;
        } else {
            initialValue = valueArray.length > 0 ? valueArray[0] : '';
        }

        super(parent, name, initialValue, 'select');

        this._values = valueArray;
        this._names = Array.isArray(values) ? values : Object.keys(values);

        this._menu = null;
        this._menuItems = [];
        this._activeIndex = Math.max(0, this._values.indexOf(initialValue));
        this._menuHandlers = null;
        this._menuTimer = null;
        this._menuClosing = false;

        // Trigger
        this.$select = document.createElement('div');
        this.$select.classList.add('select');
        this.$select.tabIndex = 0;
        this.$select.setAttribute('role', 'combobox');
        this.$select.setAttribute('aria-haspopup', 'listbox');
        this.$select.setAttribute('aria-expanded', 'false');

        this.$selectValue = document.createElement('span');
        this.$selectValue.classList.add('select-value');

        this.$selectArrow = document.createElement('span');
        this.$selectArrow.classList.add('select-arrow');
        this.$selectArrow.setAttribute('aria-hidden', 'true');
        this.$selectArrow.innerHTML = ICON_SELECT_CHEVRON;

        // Invisible native select: keeps mobile behaviour + form semantics
        this.$input = document.createElement('select');
        this.$input.classList.add('select-native');
        this.$input.tabIndex = -1;
        this._names.forEach((label, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = label;
            this.$input.appendChild(option);
        });

        this.$input.addEventListener('change', () => {
            const index = parseInt(this.$input.value, 10);
            if (!Number.isInteger(index)) return;
            this._setIndex(index, true);
        });

        // Desktop: keep the native popup closed and use the themed menu instead.
        // Runs on the native select's own target phase, so a second click on an
        // already-open trigger is unambiguous — toggle.
        // One click fires both pointerdown and mousedown: handle the gesture once.
        let gestureHandled = false;
        const intercept = (e) => {
            if (this._isTouch(e)) return; // native picker on touch devices
            if (e.cancelable) e.preventDefault();
            e.stopPropagation();
            if (e.type === 'mousedown' && gestureHandled) return;
            gestureHandled = true;
            this.toggleMenu();
        };
        const endGesture = () => { gestureHandled = false; };
        this.$input.addEventListener('pointerup', endGesture);
        this.$input.addEventListener('pointercancel', endGesture);
        this.$input.addEventListener('pointerdown', intercept);
        this.$input.addEventListener('mousedown', intercept);
        this.$input.addEventListener('click', (e) => {
            if (this._isTouch(e)) return;
            if (e.cancelable) e.preventDefault();
        });

        // Keyboard on the trigger
        this.$select.addEventListener('keydown', (e) => {
            e.stopPropagation();
            const len = this._values.length;
            if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.openMenu();
                if (e.key === 'ArrowDown') this._setActive((this._activeIndex + 1) % Math.max(1, len));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.openMenu();
                this._setActive((this._activeIndex - 1 + len) % Math.max(1, len));
            } else if (e.key === 'Escape') {
                this.closeMenu();
            }
        });
        this.$select.addEventListener('blur', (e) => {
            const next = e.relatedTarget;
            if (this._menu && next && this._menu.contains(next)) return;
            this.closeMenu();
        });

        this.$select.appendChild(this.$selectValue);
        this.$select.appendChild(this.$selectArrow);
        this.$select.appendChild(this.$input);

        this.$widget.appendChild(this.$select);
        this.updateDisplay();
    }

    /**
     * True when the gesture comes from a touch-capable device.
     * @param {PointerEvent|MouseEvent} [e]
     * @returns {boolean}
     */
    _isTouch(e) {
        if (e && e.pointerType === 'touch') return true;
        if (e && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return true;
        if (e && e.type === 'touchstart') return true;
        if (e && typeof e.pointerType === 'string' && e.pointerType !== '') return false;
        if (typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches) return true;
        return false;
    }

    /**
     * Container for the dropdown. It must live INSIDE the shadow root: light-DOM
     * children of the host are not rendered (unless slotted) and shadow styles do
     * not reach them. Appending next to .wrapper also keeps the menu clear of
     * .wrapper's overflow clipping.
     * @returns {HTMLElement}
     */
    _menuHost() {
        const root = this.parent && this.parent.root;
        if (root && root.shadowRoot) return root.shadowRoot;
        if (root && root.$el) return root.$el;
        return this.$el;
    }

    openMenu() {
        if (this._locked || !this._values.length) return;
        if (this._hidden) return;
        // Re-open while the fade-out is still running: cancel it and start clean.
        if (this._menu) {
            if (!this._menuClosing) return;
            this._removeMenu();
        }

        const menu = document.createElement('div');
        menu.classList.add('select-menu');
        menu.setAttribute('role', 'listbox');
        menu.tabIndex = -1;

        this._menuItems = [];
        this._names.forEach((label, index) => {
            const item = document.createElement('div');
            item.classList.add('select-option');
            item.setAttribute('role', 'option');
            item.dataset.index = String(index);

            const text = document.createElement('span');
            text.classList.add('select-option-label');
            text.textContent = label == null ? '' : String(label);

            const check = document.createElement('span');
            check.classList.add('select-option-check');
            check.setAttribute('aria-hidden', 'true');
            check.innerHTML = ICON_SELECT_CHECK;

            item.appendChild(text);
            item.appendChild(check);
            item.addEventListener('pointerenter', () => this._setActive(index));
            item.addEventListener('mousedown', (e) => e.preventDefault());
            item.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this._pick(index);
            });

            menu.appendChild(item);
            this._menuItems.push(item);
        });

        this._menuHost().appendChild(menu);
        this._menu = menu;
        Effects.registerMenu(this);

        // Keep focus on the trigger while clicking options (prevents blur-close).
        menu.addEventListener('mousedown', (e) => {
            if (e.target !== menu) e.preventDefault();
        });

        this.$select.classList.add('_open');
        this.$select.setAttribute('aria-expanded', 'true');
        this._positionMenu();
        this._syncOptions();

        // The shadow root is closed: composedPath() seen from a document listener never
// contains shadow children, and document *capture* runs before the menu itself.
// So listen in the bubble phase — by then the menu's own handlers already ran —
// and close only when the gesture started outside the trigger/menu.
let startedInside = false;
const markInside = (e) => {
    const target = e.target;
    if (!target) return;
    startedInside = startedInside || !!(menu.contains(target) || this.$select.contains(target));
};
// Capture on the menu (an ancestor of the options), bubble on the trigger:
// openMenu() runs during the trigger's target phase, so a capture listener
// registered there would be too late for the very gesture that opens the menu.
menu.addEventListener('pointerdown', markInside, true);
menu.addEventListener('mousedown', markInside, true);
this.$select.addEventListener('pointerdown', markInside);
this.$select.addEventListener('mousedown', markInside);

const onPointerDown = () => {
    const wasInside = startedInside;
    startedInside = false;
    if (wasInside) return;
    this.closeMenu();
};
        const onKeyDown = (e) => {
            if (!this._menu) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.closeMenu();
                this.$select.focus({ preventScroll: true });
                return;
            }
            if (e.key === 'Tab') {
                this.closeMenu();
                return;
            }
            const len = this._values.length;
            if (!len) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                const dir = e.key === 'ArrowDown' ? 1 : -1;
                this._setActive((this._activeIndex + dir + len) % len);
                return;
            }
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                this._pick(this._activeIndex);
            }
        };
        const reposition = () => {
            if (!this._menu) return;
            this._positionMenu();
        };
        // Panel list scrolling moves the trigger — drop the menu instead of chasing it.
        const closeOnScroll = () => this.closeMenu();

        this._menuHandlers = { onPointerDown, onKeyDown, reposition, markInside, closeOnScroll };
        // Bubble phase: menu handlers run first, so startedInside is known by now.
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', reposition);
            window.visualViewport.addEventListener('scroll', reposition);
        }
        const scroller = this._scroller();
        if (scroller) scroller.addEventListener('scroll', closeOnScroll, { passive: true });
    }

    /** Scrollable controller list of the panel. */
    _scroller() {
        const root = this.parent && this.parent.root;
        return root && root.$children ? root.$children : null;
    }

    /**
     * Close the dropdown with a short fade-out.
     * @param {boolean} [immediate] - Skip the animation (e.g. panel teardown)
     */
    closeMenu(immediate = false) {
        if (!this._menu) return;
        if (this._menuClosing) return;

        this.$select.classList.remove('_open');
        this.$select.setAttribute('aria-expanded', 'false');

        if (immediate || this._prefersReducedMotion()) {
            this._removeMenu();
            return;
        }

        this._menuClosing = true;
        this._menu.classList.add('_closing');
        this._menuTimer = setTimeout(() => {
            this._menuTimer = null;
            this._removeMenu();
        }, SelectController.CLOSE_MS);
    }

    /** Fade-out duration, kept in sync with the `.select-menu` transition. */
    static CLOSE_MS = 140;

    _prefersReducedMotion() {
        return typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /** Tear down listeners and remove the menu node. */
    _removeMenu() {
        const menu = this._menu;
        if (!menu) return;
        this._menu = null;
        this._menuClosing = false;
        this._menuItems = [];
        Effects.unregisterMenu(this);

        if (this._menuTimer) {
            clearTimeout(this._menuTimer);
            this._menuTimer = null;
        }

        if (this._menuHandlers) {
            const { onPointerDown, onKeyDown, reposition, markInside, closeOnScroll } = this._menuHandlers;
            this._menuHandlers = null;
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', reposition);
                window.visualViewport.removeEventListener('scroll', reposition);
            }
            const scroller = this._scroller();
            if (scroller) scroller.removeEventListener('scroll', closeOnScroll);
            menu.removeEventListener('pointerdown', markInside, true);
            menu.removeEventListener('mousedown', markInside, true);
            this.$select.removeEventListener('pointerdown', markInside);
            this.$select.removeEventListener('mousedown', markInside);
        }

        if (menu.parentNode) menu.parentNode.removeChild(menu);
    }

    /**
     * Choose an option, then close with the fade-out.
     * @param {number} index
     */
    _pick(index) {
        this._setIndex(index, true);
        this.closeMenu();
        this.$select.focus({ preventScroll: true });
    }

    toggleMenu() {
        if (this._menu && !this._menuClosing) this.closeMenu();
        else this.openMenu();
    }

    /** Place the menu under (or above) the trigger, clamped to the viewport. */
    _positionMenu() {
        const menu = this._menu;
        if (!menu) return;
        const rect = this.$select.getBoundingClientRect();
        if (!rect.width && !rect.height) return; // controller hidden / not laid out

        const margin = 8;
        const gap = 4;

        const vv = window.visualViewport;
        const vw = vv ? vv.width : window.innerWidth;
        const vh = vv ? vv.height : window.innerHeight;
        const vOffX = vv ? vv.offsetLeft : 0;
        const vOffY = vv ? vv.offsetTop : 0;

        menu.style.maxHeight = Math.max(96, vh - margin * 2) + 'px';
        menu.style.minWidth = Math.round(rect.width) + 'px';
        menu.style.left = '0px';
        menu.style.top = '0px';

        const menuW = menu.offsetWidth;
        const menuH = menu.offsetHeight;

        let left = rect.left;
        left = Math.max(vOffX + margin, Math.min(left, vOffX + vw - menuW - margin));

        let top = rect.bottom + gap;
        if (top + menuH > vOffY + vh - margin) {
            const above = rect.top - gap - menuH;
            top = above >= vOffY + margin ? above : Math.max(vOffY + margin, vOffY + vh - menuH - margin);
        }

        menu.style.left = Math.round(left) + 'px';
        menu.style.top = Math.round(top) + 'px';
    }

    _setActive(index) {
        if (!this._menuItems.length) return;
        const len = this._menuItems.length;
        this._activeIndex = ((index % len) + len) % len;
        this._menuItems.forEach((item, i) => {
            item.classList.toggle('_active', i === this._activeIndex);
        });
        const active = this._menuItems[this._activeIndex];
        if (active && active.scrollIntoView) {
            active.scrollIntoView({ block: 'nearest' });
        }
    }

    _syncOptions() {
        const selectedIndex = this._values.indexOf(this._value);
        this._activeIndex = selectedIndex >= 0 ? selectedIndex : 0;
        this._menuItems.forEach((item, i) => {
            const isSelected = i === selectedIndex;
            item.classList.toggle('_selected', isSelected);
            item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            item.classList.toggle('_active', i === this._activeIndex);
        });
    }

    /**
     * Select by index and sync native + trigger display.
     * @param {number} index
     * @param {boolean} [notify] - Call the change handler
     */
    _setIndex(index, notify) {
        if (!Number.isInteger(index) || index < 0 || index >= this._values.length) return;
        const next = this._values[index];
        this._activeIndex = index;
        if (notify) {
            this.value(next);
        } else {
            this._value = next;
            this.updateDisplay();
        }
    }

    /**
     * Gets or sets the selected value.
     * @param {*} [value]
     * @returns {*|SelectController}
     */
    value(value) {
        if (value === undefined) return this._value;
        if (!this._values.includes(value)) return this;
        this._value = value;
        this._callOnChange();
        this.updateDisplay();
        return this;
    }

    lock() {
        this.closeMenu(true);
        return super.lock();
    }

    hide() {
        this.closeMenu(true);
        return super.hide();
    }

    destroy() {
        this.closeMenu(true);
        return super.destroy();
    }

    updateDisplay() {
        const index = this._values.indexOf(this._value);
        const safeIndex = index >= 0 ? index : 0;
        if (this.$input) this.$input.value = String(safeIndex);
        if (this.$selectValue) {
            const label = this._names[safeIndex];
            this.$selectValue.textContent = label == null ? '' : String(label);
        }
        if (this._menu) this._syncOptions();
    }
}

// --- CheckboxController ---
class CheckboxController extends Controller {
    constructor(parent, name, value = false) {
        super(parent, name, value, 'checkbox');

        // Styled box in the panel theme; the native checkbox stays inside, invisible,
        // so clicks, touch and form semantics keep working like the custom select
        this.$box = document.createElement('span');
        this.$box.classList.add('checkbox');
        this.$box.innerHTML = ICON_SELECT_CHECK;

        this.$input = document.createElement('input');
        this.$input.type = 'checkbox';
        this.$input.checked = value;
        this.$input.tabIndex = -1;

        this.$input.addEventListener('change', () => {
            this.value(this.$input.checked);
        });

        // Stop event bubbling for keyboard events on checkbox
        this.$input.addEventListener('keydown', (e) => {
            e.stopPropagation();
        });
        this.$input.addEventListener('keyup', (e) => {
            e.stopPropagation();
        });

        // Make widget clickable to increase click area
        this.$widget.addEventListener('click', (e) => {
            // Only toggle if click is not directly on the input
            if (e.target !== this.$input) {
                e.preventDefault();
                this.$input.checked = !this.$input.checked;
                this.value(this.$input.checked);
            }
        });

        this.$box.appendChild(this.$input);
        this.$widget.appendChild(this.$box);
        this.updateDisplay();
    }

    updateDisplay() {
        this.$input.checked = this._value;
        if (this.$box) this.$box.classList.toggle('_checked', !!this._value);
    }
}

// --- TextController ---
class TextController extends Controller {
    constructor(parent, value = '') {
        super(parent, '', value, 'text');

        this.$name.style.display = 'none';
        this.$widget.style.width = '100%';
        this.$widget.style.flex = '1 1 100%';

        this.$text = document.createElement('span');
        this.$text.classList.add('text-display');
        this.$text.textContent = value == null ? '' : String(value);
        this.$widget.appendChild(this.$text);
    }

    updateDisplay() {
        this.$text.textContent = this._value == null ? '' : String(this._value);
    }
}

// --- ImageController ---
class ImageController extends Controller {
    constructor(parent, src) {
        super(parent, '', src, 'image');

        this.$name.style.display = 'none';
        this.$widget.style.width = '100%';
        this.$widget.style.flex = '1 1 100%';

        this.$img = document.createElement('img');
        this.$img.classList.add('image-display');
        this.$img.alt = '';
        this._setImageSrc(src);
        this.$widget.appendChild(this.$img);
    }

    _setImageSrc(src) {
        if (typeof src === 'string') {
            this.$img.src = src;
        } else if (src && (src.src || src.nodeName === 'IMG')) {
            this.$img.src = src.src || '';
        }
    }

    value(src) {
        if (src !== undefined) {
            this._value = src;
            this._setImageSrc(src);
            this._callOnChange();
            return this;
        }
        return this._value;
    }

    updateDisplay() {
        this._setImageSrc(this._value);
    }
}

// --- CanvasController ---
class CanvasController extends Controller {
    constructor(parent, canvas) {
        super(parent, '', canvas, 'canvas');

        this.$name.style.display = 'none';
        this.$widget.style.width = '100%';
        this.$widget.style.flex = '1 1 100%';

        this.$host = document.createElement('div');
        this.$host.classList.add('canvas-display-host');
        this.$widget.appendChild(this.$host);

        this._mount(canvas);
    }

    _mount(canvas) {
        this.$host.replaceChildren();
        if (canvas && canvas.nodeName === 'CANVAS') {
            canvas.classList.add('canvas-display');
            this.$host.appendChild(canvas);
        }
    }

    value(canvas) {
        if (canvas !== undefined) {
            this._value = canvas;
            this._mount(canvas);
            this._callOnChange();
            return this;
        }
        return this._value;
    }

    updateDisplay() {
        this._mount(this._value);
    }

    reset() {
        this.value(this._initialValue);
        return this;
    }
}

// --- Pose2DController ---
/**
 * 2D unit-square pose pad (0..1 on both axes) with a draggable point on a 10×10 grid.
 */
class Pose2DController extends Controller {
    constructor(parent, name, value = { x: 0.5, y: 0.5 }) {
        const normalized = Utils.normalizePose2d(value);
        super(parent, name, normalized, 'pose2d');
        this._initialValue = { x: normalized.x, y: normalized.y };
        this._value = { x: normalized.x, y: normalized.y };
        this._dragging = false;
        this._fineDrag = false;
        this._lastPointerX = 0;
        this._lastPointerY = 0;
        this._resetTween = { value: 0 };

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('pose2d-pad');
        this.$canvas.setAttribute('aria-label', name || 'Pose 2D');
        this._wrapCanvasWithReset(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this._onPointerMove = (e) => {
            if (!this._dragging) return;
            e.preventDefault();
            this._dragTo(e);
        };
        this._onPointerUp = () => {
            if (!this._dragging) return;
            this._dragging = false;
            this._fineDrag = false;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._resetTween);
            this._dragging = true;
            const { x, y } = Utils.getPointerClient(e);
            this._lastPointerX = x;
            this._lastPointerY = y;
            this._fineDrag = !!e.shiftKey;
            // Shift+drag is relative: keep the current value instead of snapping to the pointer
            if (!this._fineDrag) {
                this._setFromPointer(e);
            }
            document.addEventListener('mousemove', this._onPointerMove);
            document.addEventListener('touchmove', this._onPointerMove, { passive: false });
            document.addEventListener('mouseup', this._onPointerUp);
            document.addEventListener('touchend', this._onPointerUp);
            document.addEventListener('touchcancel', this._onPointerUp);
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });

        requestAnimationFrame(() => this.updateDisplay());
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    /**
     * Pointer move while dragging: absolute tracking, or relative Shift+drag (10× slower).
     * @param {MouseEvent|TouchEvent} e
     */
    _dragTo(e) {
        const { x, y } = Utils.getPointerClient(e);
        if (e.shiftKey) {
            if (!this._fineDrag) {
                // Entering fine mode mid-drag: continue from the current value
                this._fineDrag = true;
                this._lastPointerX = x;
                this._lastPointerY = y;
                return;
            }
            this._setFromPointerDelta(x - this._lastPointerX, y - this._lastPointerY);
            this._lastPointerX = x;
            this._lastPointerY = y;
            return;
        }
        this._fineDrag = false;
        this._lastPointerX = x;
        this._lastPointerY = y;
        this._setFromPointer(e);
    }

    _setFromPointer(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const innerW = Math.max(1, rect.width);
        const innerH = Math.max(1, rect.height);
        let nx = (clientX - rect.left) / innerW;
        let ny = (clientY - rect.top) / innerH;
        nx = Math.min(1, Math.max(0, nx));
        ny = Math.min(1, Math.max(0, ny));
        // Screen Y grows down; pose Y grows up.
        this._value = { x: nx, y: 1 - ny };
        this._callOnChange();
        this.updateDisplay();
    }

    /**
     * Shift+drag: move the value by the pointer delta scaled down by PAD_FINE_DRAG_SCALE.
     * @param {number} dx
     * @param {number} dy
     */
    _setFromPointerDelta(dx, dy) {
        const rect = this.$canvas.getBoundingClientRect();
        const innerW = Math.max(1, rect.width);
        const innerH = Math.max(1, rect.height);
        // Screen Y grows down; pose Y grows up.
        this._value = Utils.normalizePose2d({
            x: this._value.x + (dx / innerW) * PAD_FINE_DRAG_SCALE,
            y: this._value.y - (dy / innerH) * PAD_FINE_DRAG_SCALE,
        });
        this._callOnChange();
        this.updateDisplay();
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._resetTween);
            const normalized = Utils.normalizePose2d(next);
            this._value = { x: normalized.x, y: normalized.y };
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return { x: this._value.x, y: this._value.y };
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientWidth)),
        );
        const cssH = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientHeight || cssW)),
        );
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const light = this._isLightTheme();
        const pad = 0;
        const sizeW = cssW;
        const sizeH = cssH;

        ctx.clearRect(0, 0, cssW, cssH);

        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 10; i++) {
            const tx = (sizeW * i) / 10;
            const ty = (sizeH * i) / 10;
            ctx.beginPath();
            ctx.moveTo(tx, 0);
            ctx.lineTo(tx, sizeH);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, ty);
            ctx.lineTo(sizeW, ty);
            ctx.stroke();
        }

        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.18)';
        const midX = sizeW * 0.5;
        const midY = sizeH * 0.5;
        ctx.beginPath();
        ctx.moveTo(midX, 0);
        ctx.lineTo(midX, sizeH);
        ctx.moveTo(0, midY);
        ctx.lineTo(sizeW, midY);
        ctx.stroke();

        const px = this._value.x * sizeW;
        const py = (1 - this._value.y) * sizeH;
        const root = this.parent && this.parent.root;
        const host = root && root.$el;
        let accent = '#6ee7b7';
        if (host) {
            const computed = getComputedStyle(host).getPropertyValue('--accent-color').trim();
            if (computed) accent = computed;
        }
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(4, Math.min(sizeW, sizeH) * 0.045), 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.55)';
        ctx.stroke();

        Utils.drawCanvasValueLabel(
            ctx,
            `${Utils.formatCompactNumber(this._value.x)} / ${Utils.formatCompactNumber(this._value.y)}`,
            cssW,
            cssH,
            light,
        );
    }

    reset() {
        SimpleTweener.remove(this._resetTween);
        const from = { x: this._value.x, y: this._value.y };
        const to = { x: this._initialValue.x, y: this._initialValue.y };
        if (Math.abs(from.x - to.x) < 1e-6 && Math.abs(from.y - to.y) < 1e-6) {
            return this;
        }
        this._resetTween.value = 0;
        SimpleTweener.to(
            this._resetTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                this._value = {
                    x: from.x + (to.x - from.x) * t,
                    y: from.y + (to.y - from.y) * t,
                };
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = { x: to.x, y: to.y };
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }
}

// --- Pose3DController ---
/**
 * 3D orientation controller: draggable RGB cube (Blender-style).
 * Click a face to snap that face toward the camera. Value is unit quaternion { x, y, z, w }.
 */
class Pose3DController extends Controller {
    constructor(parent, name, value = { x: 0, y: 0, z: 0, w: 1 }) {
        const normalized = Utils.normalizePose3d(value);
        super(parent, name, normalized, 'pose3d');
        this._initialValue = { ...normalized };
        this._value = { ...normalized };
        this._dragging = false;
        this._dragMoved = false;
        this._lastX = 0;
        this._lastY = 0;
        this._startX = 0;
        this._startY = 0;
        this._faceHits = [];
        this._snapTween = { value: 0 };

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('pose3d-view');
        this.$canvas.setAttribute('aria-label', name || 'Pose 3D');
        this._wrapCanvasWithReset(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this._onPointerMove = (e) => {
            if (!this._dragging) return;
            e.preventDefault();
            const { x, y } = Utils.getPointerClient(e);
            const dx = x - this._lastX;
            const dy = y - this._lastY;
            this._lastX = x;
            this._lastY = y;
            if (Math.abs(x - this._startX) + Math.abs(y - this._startY) > 4) {
                this._dragMoved = true;
            }
            if (this._dragMoved) {
                this._applyDrag(dx, dy, !!e.shiftKey);
            }
        };
        this._onPointerUp = (e) => {
            if (!this._dragging) return;
            this._dragging = false;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);

            if (!this._dragMoved) {
                const { x, y } = Utils.getPointerClient(e);
                this._snapFaceAt(x, y);
            }
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._snapTween);
            const { x, y } = Utils.getPointerClient(e);
            this._dragging = true;
            this._dragMoved = false;
            this._lastX = x;
            this._lastY = y;
            this._startX = x;
            this._startY = y;
            document.addEventListener('mousemove', this._onPointerMove);
            document.addEventListener('touchmove', this._onPointerMove, { passive: false });
            document.addEventListener('mouseup', this._onPointerUp);
            document.addEventListener('touchend', this._onPointerUp);
            document.addEventListener('touchcancel', this._onPointerUp);
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });

        requestAnimationFrame(() => this.updateDisplay());
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    /**
     * @param {number} dx
     * @param {number} dy
     * @param {boolean} [fine] - Shift: ~10× slower rotation for precise aiming tweaks
     */
    _applyDrag(dx, dy, fine = false) {
        SimpleTweener.remove(this._snapTween);
        const sens = fine ? 0.0012 : 0.012;
        const qYaw = Utils.quatFromAxisAngle(0, 1, 0, dx * sens);
        const qPitch = Utils.quatFromAxisAngle(1, 0, 0, dy * sens);
        let q = Utils.quatMultiply(qYaw, this._value);
        q = Utils.quatMultiply(q, qPitch);
        this._value = Utils.normalizePose3d(q);
        this._callOnChange();
        this.updateDisplay();
    }

    _rotateVec(q, v) {
        const ix = q.w * v.x + q.y * v.z - q.z * v.y;
        const iy = q.w * v.y + q.z * v.x - q.x * v.z;
        const iz = q.w * v.z + q.x * v.y - q.y * v.x;
        const iw = -q.x * v.x - q.y * v.y - q.z * v.z;
        return {
            x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
            y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
            z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
        };
    }

    _snapFaceAt(clientX, clientY) {
        const rect = this.$canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        // Prefer frontmost hit (already sorted back→front in _faceHits; search from end).
        let hit = null;
        for (let i = this._faceHits.length - 1; i >= 0; i--) {
            const face = this._faceHits[i];
            if (Utils.pointInPoly(x, y, face.poly)) {
                hit = face;
                break;
            }
        }
        if (!hit) return;

        // Orient so the clicked face normal points toward the camera (+Z).
        const from = {
            x: this._value.x,
            y: this._value.y,
            z: this._value.z,
            w: this._value.w,
        };
        const to = Utils.quatFromUnitVectors(hit.normal, { x: 0, y: 0, z: 1 });

        this._snapTween.value = 0;
        SimpleTweener.to(
            this._snapTween,
            { value: 1 },
            280,
            (t) => {
                this._value = Utils.quatSlerp(from, to, t);
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = Utils.normalizePose3d(to);
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._snapTween);
            this._value = Utils.normalizePose3d(next);
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return { x: this._value.x, y: this._value.y, z: this._value.z, w: this._value.w };
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientWidth)),
        );
        const cssH = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientHeight || cssW)),
        );
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const light = this._isLightTheme();
        ctx.clearRect(0, 0, cssW, cssH);

        const q = this._value;
        const s = 0.55;
        const vertsLocal = [
            { x: -s, y: -s, z: -s },
            { x:  s, y: -s, z: -s },
            { x:  s, y:  s, z: -s },
            { x: -s, y:  s, z: -s },
            { x: -s, y: -s, z:  s },
            { x:  s, y: -s, z:  s },
            { x:  s, y:  s, z:  s },
            { x: -s, y:  s, z:  s },
        ];
        const verts = vertsLocal.map((v) => this._rotateVec(q, v));

        const scale = Math.min(cssW, cssH) * 0.386;
        const project = (v) => {
            const dist = 3;
            const f = dist / (dist - v.z);
            return {
                x: cssW * 0.5 + v.x * f * scale,
                y: cssH * 0.5 - v.y * f * scale,
                z: v.z,
            };
        };
        const pts = verts.map(project);

        // Blender-like axis colors: +X red, +Y green, +Z blue (negatives darker).
        const faces = [
            { idx: [1, 2, 6, 5], normal: { x: 1, y: 0, z: 0 }, color: 'rgba(220, 60, 50, 0.88)', label: '+X' },
            { idx: [0, 4, 7, 3], normal: { x: -1, y: 0, z: 0 }, color: 'rgba(140, 35, 30, 0.88)', label: '-X' },
            { idx: [3, 7, 6, 2], normal: { x: 0, y: 1, z: 0 }, color: 'rgba(60, 190, 90, 0.88)', label: '+Y' },
            { idx: [0, 1, 5, 4], normal: { x: 0, y: -1, z: 0 }, color: 'rgba(30, 110, 50, 0.88)', label: '-Y' },
            { idx: [4, 5, 6, 7], normal: { x: 0, y: 0, z: 1 }, color: 'rgba(55, 140, 230, 0.92)', label: '+Z' },
            { idx: [0, 3, 2, 1], normal: { x: 0, y: 0, z: -1 }, color: 'rgba(30, 70, 130, 0.9)', label: '-Z' },
        ];

        faces.sort((a, b) => {
            const za = (pts[a.idx[0]].z + pts[a.idx[1]].z + pts[a.idx[2]].z + pts[a.idx[3]].z) * 0.25;
            const zb = (pts[b.idx[0]].z + pts[b.idx[1]].z + pts[b.idx[2]].z + pts[b.idx[3]].z) * 0.25;
            return za - zb;
        });

        this._faceHits = [];
        for (const face of faces) {
            const poly = face.idx.map((i) => ({ x: pts[i].x, y: pts[i].y }));
            const depth = (pts[face.idx[0]].z + pts[face.idx[1]].z + pts[face.idx[2]].z + pts[face.idx[3]].z) * 0.25;
            this._faceHits.push({ poly, normal: face.normal, depth, label: face.label });

            ctx.beginPath();
            ctx.moveTo(poly[0].x, poly[0].y);
            for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
            ctx.closePath();
            ctx.fillStyle = face.color;
            ctx.fill();
            ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.4)' : 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Axis letter on the face (Blender nav cube vibe)
            const cx = (poly[0].x + poly[1].x + poly[2].x + poly[3].x) * 0.25;
            const cy = (poly[0].y + poly[1].y + poly[2].y + poly[3].y) * 0.25;
            const nWorld = this._rotateVec(q, face.normal);
            if (nWorld.z > 0.15) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
                ctx.font = `600 ${Math.max(8, Math.min(cssW, cssH) * 0.08)}px -apple-system, BlinkMacSystemFont, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(face.label.replace('+', '').replace('-', ''), cx, cy);
            }
        }

        const qv = this._value;
        Utils.drawCanvasValueLabel(
            ctx,
            [
                Utils.formatCompactNumber(qv.x),
                Utils.formatCompactNumber(qv.y),
                Utils.formatCompactNumber(qv.z),
                Utils.formatCompactNumber(qv.w),
            ].join(' / '),
            cssW,
            cssH,
            light,
        );
    }

    reset() {
        SimpleTweener.remove(this._snapTween);
        const from = {
            x: this._value.x,
            y: this._value.y,
            z: this._value.z,
            w: this._value.w,
        };
        const to = { ...this._initialValue };
        this._snapTween.value = 0;
        SimpleTweener.to(
            this._snapTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                this._value = Utils.quatSlerp(from, to, t);
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = Utils.normalizePose3d(to);
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }
}

// --- AngleController ---
/**
 * Angle dial: circle with a ray and draggable handle.
 * Value is radians in [0, 2π); 0 points +X (right), increases counterclockwise.
 */
class AngleController extends Controller {
    constructor(parent, name, value = 0) {
        const normalized = Utils.normalizeAngle(value);
        super(parent, name, normalized, 'angle');
        this._initialValue = normalized;
        this._value = normalized;
        this._dragging = false;
        this._fineDrag = false;
        this._lastPointerAngle = 0;
        this._fineAngleUsable = false;
        this._resetTween = { value: 0 };

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('angle-dial');
        this.$canvas.setAttribute('aria-label', name || 'Angle');
        this._wrapCanvasWithReset(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this._onPointerMove = (e) => {
            if (!this._dragging) return;
            e.preventDefault();
            this._dragTo(e);
        };
        this._onPointerUp = () => {
            if (!this._dragging) return;
            this._dragging = false;
            this._fineDrag = false;
            this._fineAngleUsable = false;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._resetTween);
            this._dragging = true;
            this._fineDrag = !!e.shiftKey;
            // Shift+drag is relative: keep the current angle instead of snapping to the pointer
            if (this._fineDrag) {
                const { x, y } = Utils.getPointerClient(e);
                const polar = this._pointerPolar(x, y);
                this._lastPointerAngle = polar.angle;
                this._fineAngleUsable = polar.radius >= this._fineMinRadius();
            } else {
                this._setFromPointer(e);
            }
            document.addEventListener('mousemove', this._onPointerMove);
            document.addEventListener('touchmove', this._onPointerMove, { passive: false });
            document.addEventListener('mouseup', this._onPointerUp);
            document.addEventListener('touchend', this._onPointerUp);
            document.addEventListener('touchcancel', this._onPointerUp);
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });

        requestAnimationFrame(() => this.updateDisplay());
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    /**
     * Pointer move while dragging: absolute tracking, or Shift+drag where the needle
     * follows the pointer's rotation around the dial center, 10× slower.
     * @param {MouseEvent|TouchEvent} e
     */
    _dragTo(e) {
        const { x, y } = Utils.getPointerClient(e);
        if (e.shiftKey) {
            const { angle, radius } = this._pointerPolar(x, y);
            const usable = radius >= this._fineMinRadius();
            if (!this._fineDrag) {
                // Entering fine mode mid-drag: continue from the current angle
                this._fineDrag = true;
                this._lastPointerAngle = angle;
                this._fineAngleUsable = usable;
                return;
            }
            if (usable && this._fineAngleUsable) {
                let delta = angle - this._lastPointerAngle;
                if (delta > Math.PI) delta -= Math.PI * 2;
                if (delta < -Math.PI) delta += Math.PI * 2;
                this._value = Utils.normalizeAngle(this._value + delta * PAD_FINE_DRAG_SCALE);
                this._callOnChange();
                this.updateDisplay();
            }
            // Near the center the pointer angle is noisy: re-anchor without turning
            this._lastPointerAngle = angle;
            this._fineAngleUsable = usable;
            return;
        }
        this._fineDrag = false;
        this._fineAngleUsable = false;
        this._setFromPointer(e);
    }

    /**
     * Pointer position in dial coordinates: angle (0 = +X, CCW) and distance from the center.
     * @param {number} clientX
     * @param {number} clientY
     * @returns {{ angle: number, radius: number }}
     */
    _pointerPolar(clientX, clientY) {
        const rect = this.$canvas.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const dx = clientX - cx;
        const dy = clientY - cy;
        // Math convention: 0 = +X, CCW. Screen Y grows down → flip.
        return { angle: Math.atan2(-dy, dx), radius: Math.hypot(dx, dy) };
    }

    /**
     * Radius below which the pointer angle is too noisy to turn the dial (20% of the pad).
     * @returns {number}
     */
    _fineMinRadius() {
        const rect = this.$canvas.getBoundingClientRect();
        return Math.max(8, Math.min(rect.width, rect.height) * 0.2);
    }

    _setFromPointer(e) {
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        // Math convention: 0 = +X, CCW. Screen Y grows down → flip.
        this._value = Utils.normalizeAngle(this._pointerPolar(clientX, clientY).angle);
        this._callOnChange();
        this.updateDisplay();
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._resetTween);
            this._value = Utils.normalizeAngle(next);
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return this._value;
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientWidth)),
        );
        const cssH = Math.min(
            Utils.POSE_CANVAS_MAX,
            Math.max(1, Math.round(canvas.clientHeight || cssW)),
        );
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const light = this._isLightTheme();
        ctx.clearRect(0, 0, cssW, cssH);

        const cx = cssW * 0.5;
        const cy = cssH * 0.5;
        const handleR = Math.max(4, Math.min(cssW, cssH) * 0.055);
        const ringR = Math.min(cssW, cssH) * 0.5 - handleR - 2;

        // Outer ring
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Light crosshair
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - ringR, cy);
        ctx.lineTo(cx + ringR, cy);
        ctx.moveTo(cx, cy - ringR);
        ctx.lineTo(cx, cy + ringR);
        ctx.stroke();

        const angle = this._value;
        const hx = cx + Math.cos(angle) * ringR;
        const hy = cy - Math.sin(angle) * ringR;

        const root = this.parent && this.parent.root;
        const host = root && root.$el;
        let accent = '#6ee7b7';
        if (host) {
            const computed = getComputedStyle(host).getPropertyValue('--accent-color').trim();
            if (computed) accent = computed;
        }

        // Ray
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Center dot
        ctx.fillStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, handleR * 0.35), 0, Math.PI * 2);
        ctx.fill();

        // Handle
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(hx, hy, handleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.55)';
        ctx.stroke();

        const deg = Math.round((this._value * 180) / Math.PI);
        Utils.drawCanvasValueLabel(ctx, `${deg}°`, cssW, cssH, light);
    }

    reset() {
        SimpleTweener.remove(this._resetTween);
        const from = this._value;
        const to = this._initialValue;
        let d = to - from;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < 1e-6) return this;

        this._resetTween.value = 0;
        SimpleTweener.to(
            this._resetTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                this._value = Utils.lerpAngle(from, to, t);
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = Utils.normalizeAngle(to);
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }
}

// --- JoystickController ---
/**
 * Joystick pad: unit disk with a draggable point (like angle, but radius is free).
 * Value: { x, y } in [-1, 1], clamped to the unit circle. 0° = +X, CCW.
 */
class JoystickController extends Controller {
    constructor(parent, name, value = { x: 0, y: 0 }) {
        const normalized = Utils.normalizeJoystick(value);
        super(parent, name, normalized, 'joystick');
        this._initialValue = { x: normalized.x, y: normalized.y };
        this._value = { x: normalized.x, y: normalized.y };
        this._dragging = false;
        this._fineDrag = false;
        this._lastPointerX = 0;
        this._lastPointerY = 0;
        this._resetTween = { value: 0 };

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('joystick-pad');
        this.$canvas.setAttribute('aria-label', name || 'Joystick');
        this._wrapCanvasWithReset(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this._onPointerMove = (e) => {
            if (!this._dragging) return;
            e.preventDefault();
            this._dragTo(e);
        };
        this._onPointerUp = () => {
            if (!this._dragging) return;
            this._dragging = false;
            this._fineDrag = false;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._resetTween);
            this._dragging = true;
            const { x, y } = Utils.getPointerClient(e);
            this._lastPointerX = x;
            this._lastPointerY = y;
            this._fineDrag = !!e.shiftKey;
            // Shift+drag is relative: keep the stick where it is instead of snapping to the pointer
            if (!this._fineDrag) {
                this._setFromPointer(e);
            }
            document.addEventListener('mousemove', this._onPointerMove);
            document.addEventListener('touchmove', this._onPointerMove, { passive: false });
            document.addEventListener('mouseup', this._onPointerUp);
            document.addEventListener('touchend', this._onPointerUp);
            document.addEventListener('touchcancel', this._onPointerUp);
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });
        requestAnimationFrame(() => this.updateDisplay());
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    /**
     * Pointer move while dragging: absolute tracking, or relative Shift+drag (10× slower).
     * @param {MouseEvent|TouchEvent} e
     */
    _dragTo(e) {
        const { x, y } = Utils.getPointerClient(e);
        if (e.shiftKey) {
            if (!this._fineDrag) {
                // Entering fine mode mid-drag: continue from the current stick position
                this._fineDrag = true;
                this._lastPointerX = x;
                this._lastPointerY = y;
                return;
            }
            this._setFromPointerDelta(x - this._lastPointerX, y - this._lastPointerY);
            this._lastPointerX = x;
            this._lastPointerY = y;
            return;
        }
        this._fineDrag = false;
        this._lastPointerX = x;
        this._lastPointerY = y;
        this._setFromPointer(e);
    }

    _setFromPointer(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const handleR = Math.max(4, Math.min(rect.width, rect.height) * 0.055);
        const ringR = Math.min(rect.width, rect.height) * 0.5 - handleR - 2;
        let nx = (clientX - cx) / ringR;
        let ny = -(clientY - cy) / ringR;
        this._value = Utils.normalizeJoystick({ x: nx, y: ny });
        this._callOnChange();
        this.updateDisplay();
    }

    /**
     * Shift+drag: move the stick by the pointer delta scaled down by PAD_FINE_DRAG_SCALE.
     * @param {number} dx
     * @param {number} dy
     */
    _setFromPointerDelta(dx, dy) {
        const rect = this.$canvas.getBoundingClientRect();
        const handleR = Math.max(4, Math.min(rect.width, rect.height) * 0.055);
        const ringR = Math.max(1, Math.min(rect.width, rect.height) * 0.5 - handleR - 2);
        this._value = Utils.normalizeJoystick({
            x: this._value.x + (dx / ringR) * PAD_FINE_DRAG_SCALE,
            y: this._value.y - (dy / ringR) * PAD_FINE_DRAG_SCALE,
        });
        this._callOnChange();
        this.updateDisplay();
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._resetTween);
            const normalized = Utils.normalizeJoystick(next);
            this._value = { x: normalized.x, y: normalized.y };
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return { x: this._value.x, y: this._value.y };
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.min(Utils.POSE_CANVAS_MAX, Math.max(1, Math.round(canvas.clientWidth)));
        const cssH = Math.min(Utils.POSE_CANVAS_MAX, Math.max(1, Math.round(canvas.clientHeight || cssW)));
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const light = this._isLightTheme();
        ctx.clearRect(0, 0, cssW, cssH);

        const cx = cssW * 0.5;
        const cy = cssH * 0.5;
        const handleR = Math.max(4, Math.min(cssW, cssH) * 0.055);
        const ringR = Math.min(cssW, cssH) * 0.5 - handleR - 2;

        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - ringR, cy);
        ctx.lineTo(cx + ringR, cy);
        ctx.moveTo(cx, cy - ringR);
        ctx.lineTo(cx, cy + ringR);
        ctx.stroke();

        const hx = cx + this._value.x * ringR;
        const hy = cy - this._value.y * ringR;

        const root = this.parent && this.parent.root;
        const host = root && root.$el;
        let accent = '#6ee7b7';
        if (host) {
            const computed = getComputedStyle(host).getPropertyValue('--accent-color').trim();
            if (computed) accent = computed;
        }

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.fillStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, handleR * 0.35), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(hx, hy, handleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.55)';
        ctx.stroke();

        Utils.drawCanvasValueLabel(
            ctx,
            `${Utils.formatCompactNumber(this._value.x)} / ${Utils.formatCompactNumber(this._value.y)}`,
            cssW,
            cssH,
            light,
        );
    }

    reset() {
        SimpleTweener.remove(this._resetTween);
        const from = { x: this._value.x, y: this._value.y };
        const to = { x: this._initialValue.x, y: this._initialValue.y };
        if (Math.abs(from.x - to.x) < 1e-6 && Math.abs(from.y - to.y) < 1e-6) return this;
        this._resetTween.value = 0;
        SimpleTweener.to(
            this._resetTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                this._value = Utils.normalizeJoystick({
                    x: from.x + (to.x - from.x) * t,
                    y: from.y + (to.y - from.y) * t,
                });
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = { x: to.x, y: to.y };
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }
}

// --- BezierController ---
/**
 * Cubic-bezier easing editor (CSS-style). Value: { x1, y1, x2, y2 }.
 * x1/x2 clamped to [0, 1]; y can overshoot slightly for bounce-like curves.
 */
class BezierController extends Controller {
    constructor(parent, name, value = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }) {
        const normalized = Utils.normalizeBezier(value);
        super(parent, name, normalized, 'bezier');
        this._initialValue = { ...normalized };
        this._value = { ...normalized };
        this._dragging = null; // 'p1' | 'p2' | null
        this._fineDrag = false;
        this._lastPointerX = 0;
        this._lastPointerY = 0;
        this._resetTween = { value: 0 };
        this._preview = { t: 0 };
        this._previewRaf = null;

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('bezier-pad');
        this.$canvas.setAttribute('aria-label', name || 'Bezier');
        this._wrapCanvasWithReset(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this._onPointerMove = (e) => {
            if (!this._dragging) return;
            e.preventDefault();
            this._dragTo(e);
        };
        this._onPointerUp = () => {
            if (!this._dragging) return;
            this._dragging = null;
            this._fineDrag = false;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._resetTween);
            const hit = this._hitHandle(e);
            this._dragging = hit || this._nearestHandle(e);
            const { x, y } = Utils.getPointerClient(e);
            this._lastPointerX = x;
            this._lastPointerY = y;
            this._fineDrag = !!e.shiftKey;
            // Shift+drag is relative: keep the handle where it is instead of snapping to the pointer
            if (!this._fineDrag) {
                this._setFromPointer(e);
            }
            document.addEventListener('mousemove', this._onPointerMove);
            document.addEventListener('touchmove', this._onPointerMove, { passive: false });
            document.addEventListener('mouseup', this._onPointerUp);
            document.addEventListener('touchend', this._onPointerUp);
            document.addEventListener('touchcancel', this._onPointerUp);
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });
        requestAnimationFrame(() => this.updateDisplay());
        this._startPreview();
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    _padMetrics(cssW, cssH) {
        const pad = Math.max(10, Math.min(cssW, cssH) * 0.08);
        return {
            pad,
            x0: pad,
            y0: pad,
            x1: cssW - pad,
            y1: cssH - pad,
            w: cssW - pad * 2,
            h: cssH - pad * 2,
        };
    }

    _toCanvas(nx, ny, m) {
        // Unit square: (0,0) bottom-left → screen
        return {
            x: m.x0 + nx * m.w,
            y: m.y1 - ny * m.h,
        };
    }

    _fromCanvas(px, py, m) {
        return {
            x: (px - m.x0) / m.w,
            y: (m.y1 - py) / m.h,
        };
    }

    _handlePositions(m) {
        const v = this._value;
        return {
            p1: this._toCanvas(v.x1, v.y1, m),
            p2: this._toCanvas(v.x2, v.y2, m),
            a: this._toCanvas(0, 0, m),
            b: this._toCanvas(1, 1, m),
        };
    }

    _hitHandle(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const cssW = rect.width;
        const cssH = rect.height;
        const m = this._padMetrics(cssW, cssH);
        const handles = this._handlePositions(m);
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const r = Math.max(10, Math.min(cssW, cssH) * 0.07);
        if (Math.hypot(px - handles.p1.x, py - handles.p1.y) <= r) return 'p1';
        if (Math.hypot(px - handles.p2.x, py - handles.p2.y) <= r) return 'p2';
        return null;
    }

    _nearestHandle(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const m = this._padMetrics(rect.width, rect.height);
        const handles = this._handlePositions(m);
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const d1 = Math.hypot(px - handles.p1.x, py - handles.p1.y);
        const d2 = Math.hypot(px - handles.p2.x, py - handles.p2.y);
        return d1 <= d2 ? 'p1' : 'p2';
    }

    /**
     * Pointer move while dragging: absolute tracking, or relative Shift+drag (10× slower).
     * @param {MouseEvent|TouchEvent} e
     */
    _dragTo(e) {
        const { x, y } = Utils.getPointerClient(e);
        if (e.shiftKey) {
            if (!this._fineDrag) {
                // Entering fine mode mid-drag: continue from the current handle position
                this._fineDrag = true;
                this._lastPointerX = x;
                this._lastPointerY = y;
                return;
            }
            this._setFromPointerDelta(x - this._lastPointerX, y - this._lastPointerY);
            this._lastPointerX = x;
            this._lastPointerY = y;
            return;
        }
        this._fineDrag = false;
        this._lastPointerX = x;
        this._lastPointerY = y;
        this._setFromPointer(e);
    }

    _setFromPointer(e) {
        if (!this._dragging) return;
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const m = this._padMetrics(rect.width, rect.height);
        const local = this._fromCanvas(clientX - rect.left, clientY - rect.top, m);
        const next = { ...this._value };
        if (this._dragging === 'p1') {
            next.x1 = local.x;
            next.y1 = local.y;
        } else {
            next.x2 = local.x;
            next.y2 = local.y;
        }
        this._value = Utils.normalizeBezier(next);
        this._callOnChange();
        this.updateDisplay();
    }

    /**
     * Shift+drag: move the dragged handle by the pointer delta scaled down by PAD_FINE_DRAG_SCALE.
     * @param {number} dx
     * @param {number} dy
     */
    _setFromPointerDelta(dx, dy) {
        if (!this._dragging) return;
        const rect = this.$canvas.getBoundingClientRect();
        const m = this._padMetrics(rect.width, rect.height);
        const dxU = (dx / Math.max(1, m.w)) * PAD_FINE_DRAG_SCALE;
        const dyU = -(dy / Math.max(1, m.h)) * PAD_FINE_DRAG_SCALE;
        const next = { ...this._value };
        if (this._dragging === 'p1') {
            next.x1 += dxU;
            next.y1 += dyU;
        } else {
            next.x2 += dxU;
            next.y2 += dyU;
        }
        this._value = Utils.normalizeBezier(next);
        this._callOnChange();
        this.updateDisplay();
    }

    _bezierY(t) {
        const { x1, y1, x2, y2 } = this._value;
        // Solve cubic bezier X(t)=t_target for parameter u, then Y(u).
        // Newton on X(u) - t = 0.
        let u = t;
        for (let i = 0; i < 6; i++) {
            const u2 = u * u;
            const u3 = u2 * u;
            const mt = 1 - u;
            const x = 3 * mt * mt * u * x1 + 3 * mt * u2 * x2 + u3;
            const dx = 3 * mt * mt * x1 + 6 * mt * u * (x2 - x1) + 3 * u2 * (1 - x2);
            if (Math.abs(dx) < 1e-6) break;
            u -= (x - t) / dx;
            u = Math.min(1, Math.max(0, u));
        }
        const u2 = u * u;
        const u3 = u2 * u;
        const mt = 1 - u;
        return 3 * mt * mt * u * y1 + 3 * mt * u2 * y2 + u3;
    }

    _startPreview() {
        const tick = () => {
            this._preview.t = (this._preview.t + 0.008) % 1;
            this.updateDisplay();
            this._previewRaf = requestAnimationFrame(tick);
        };
        if (!this._previewRaf) this._previewRaf = requestAnimationFrame(tick);
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._resetTween);
            this._value = Utils.normalizeBezier(next);
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return { ...this._value };
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.min(Utils.POSE_CANVAS_MAX, Math.max(1, Math.round(canvas.clientWidth)));
        const cssH = Math.min(Utils.POSE_CANVAS_MAX, Math.max(1, Math.round(canvas.clientHeight || cssW)));
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const light = this._isLightTheme();
        ctx.clearRect(0, 0, cssW, cssH);

        const m = this._padMetrics(cssW, cssH);
        const handles = this._handlePositions(m);
        const v = this._value;

        // Plot frame
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(m.x0, m.y0, m.w, m.h);

        // Diagonal
        ctx.beginPath();
        ctx.moveTo(handles.a.x, handles.a.y);
        ctx.lineTo(handles.b.x, handles.b.y);
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
        ctx.stroke();

        const root = this.parent && this.parent.root;
        const host = root && root.$el;
        let accent = '#6ee7b7';
        if (host) {
            const computed = getComputedStyle(host).getPropertyValue('--accent-color').trim();
            if (computed) accent = computed;
        }

        // Control arms
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(handles.a.x, handles.a.y);
        ctx.lineTo(handles.p1.x, handles.p1.y);
        ctx.moveTo(handles.b.x, handles.b.y);
        ctx.lineTo(handles.p2.x, handles.p2.y);
        ctx.stroke();

        // Curve
        ctx.beginPath();
        ctx.moveTo(handles.a.x, handles.a.y);
        ctx.bezierCurveTo(handles.p1.x, handles.p1.y, handles.p2.x, handles.p2.y, handles.b.x, handles.b.y);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Handles
        const hr = Math.max(4, Math.min(cssW, cssH) * 0.045);
        for (const p of [handles.p1, handles.p2]) {
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.arc(p.x, p.y, hr, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // Preview dot along curve (parameterized by time on X)
        const ty = this._bezierY(this._preview.t);
        const preview = this._toCanvas(this._preview.t, ty, m);
        ctx.fillStyle = light ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(preview.x, preview.y, Math.max(2.5, hr * 0.55), 0, Math.PI * 2);
        ctx.fill();

        Utils.drawCanvasValueLabel(
            ctx,
            `${Utils.formatCompactNumber(v.x1)} / ${Utils.formatCompactNumber(v.y1)} / ${Utils.formatCompactNumber(v.x2)} / ${Utils.formatCompactNumber(v.y2)}`,
            cssW,
            cssH,
            light,
        );
    }

    reset() {
        SimpleTweener.remove(this._resetTween);
        const from = { ...this._value };
        const to = { ...this._initialValue };
        this._resetTween.value = 0;
        SimpleTweener.to(
            this._resetTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                this._value = Utils.normalizeBezier({
                    x1: from.x1 + (to.x1 - from.x1) * t,
                    y1: from.y1 + (to.y1 - from.y1) * t,
                    x2: from.x2 + (to.x2 - from.x2) * t,
                    y2: from.y2 + (to.y2 - from.y2) * t,
                });
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = { ...to };
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }

    destroy() {
        if (this._previewRaf) cancelAnimationFrame(this._previewRaf);
        this._previewRaf = null;
        super.destroy();
    }
}

// --- RangeController ---
/**
 * Dual-thumb range slider. Value: { min, max } within [boundMin, boundMax].
 */
class RangeController extends Controller {
    constructor(parent, name, value = { min: 0.25, max: 0.75 }, boundMin = 0, boundMax = 1) {
        const bounds = Utils.normalizeRangeBounds(boundMin, boundMax);
        const normalized = Utils.normalizeRange(value, bounds.min, bounds.max);
        super(parent, name, normalized, 'range');
        this._boundMin = bounds.min;
        this._boundMax = bounds.max;
        this._decimals = 2;
        this._initialValue = { min: normalized.min, max: normalized.max };
        this._value = { min: normalized.min, max: normalized.max };
        this._activeThumb = null;

        this.$sliderTrack = document.createElement('div');
        this.$sliderTrack.classList.add('slider-track', 'range-track');

        this.$sliderFill = document.createElement('div');
        this.$sliderFill.classList.add('slider-fill', 'range-fill');

        this.$valueDisplay = document.createElement('div');
        this.$valueDisplay.classList.add('slider-value');

        this.$thumbMin = document.createElement('div');
        this.$thumbMin.classList.add('range-thumb', '_min');
        this.$thumbMax = document.createElement('div');
        this.$thumbMax.classList.add('range-thumb', '_max');

        this.$sliderTrack.appendChild(this.$sliderFill);
        this.$sliderTrack.appendChild(this.$valueDisplay);
        this.$sliderTrack.appendChild(this.$thumbMin);
        this.$sliderTrack.appendChild(this.$thumbMax);
        this.$widget.appendChild(this.$sliderTrack);

        this._setupRange();
        this.updateDisplay();
    }

    _setupRange() {
        const pickThumb = (clientX, rect) => {
            const t = (clientX - rect.left) / Math.max(1, rect.width);
            const span = this._boundMax - this._boundMin || 1;
            const v = this._boundMin + t * span;
            const dMin = Math.abs(v - this._value.min);
            const dMax = Math.abs(v - this._value.max);
            return dMin <= dMax ? 'min' : 'max';
        };

        const applyAt = (clientX) => {
            const rect = this.$sliderTrack.getBoundingClientRect();
            const t = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
            const span = this._boundMax - this._boundMin;
            let v = this._boundMin + t * span;
            const next = { min: this._value.min, max: this._value.max };
            if (this._activeThumb === 'min') {
                next.min = Math.min(v, next.max);
            } else {
                next.max = Math.max(v, next.min);
            }
            this._value = Utils.normalizeRange(next, this._boundMin, this._boundMax);
            this._callOnChange();
            this.updateDisplay();
        };

        const onMove = (e) => {
            if (!this._activeThumb) return;
            e.preventDefault();
            const { x } = Utils.getPointerClient(e);
            applyAt(x);
        };
        const onUp = () => {
            this._activeThumb = null;
            this.$sliderTrack.classList.remove('_dragging');
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('touchmove', onMove);
            document.removeEventListener('mouseup', onUp);
            document.removeEventListener('touchend', onUp);
            document.removeEventListener('touchcancel', onUp);
        };

        const onStart = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const { x } = Utils.getPointerClient(e);
            const rect = this.$sliderTrack.getBoundingClientRect();
            this._activeThumb = pickThumb(x, rect);
            this.$sliderTrack.classList.add('_dragging');
            if (this.$sliderFill) this.$sliderFill.style.transition = 'none';
            applyAt(x);
            document.addEventListener('mousemove', onMove);
            document.addEventListener('touchmove', onMove, { passive: false });
            document.addEventListener('mouseup', onUp);
            document.addEventListener('touchend', onUp);
            document.addEventListener('touchcancel', onUp);
        };

        this.$sliderTrack.addEventListener('mousedown', onStart);
        this.$sliderTrack.addEventListener('touchstart', onStart, { passive: false });
    }

    value(next) {
        if (next !== undefined) {
            this._value = Utils.normalizeRange(next, this._boundMin, this._boundMax);
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return { min: this._value.min, max: this._value.max };
    }

    min(v) {
        if (v === undefined) return this._boundMin;
        this._boundMin = v;
        if (this._boundMax < this._boundMin) this._boundMax = this._boundMin;
        this._value = Utils.normalizeRange(this._value, this._boundMin, this._boundMax);
        this.updateDisplay();
        return this;
    }

    max(v) {
        if (v === undefined) return this._boundMax;
        this._boundMax = v;
        if (this._boundMin > this._boundMax) this._boundMin = this._boundMax;
        this._value = Utils.normalizeRange(this._value, this._boundMin, this._boundMax);
        this.updateDisplay();
        return this;
    }

    updateDisplay() {
        const span = this._boundMax - this._boundMin || 1;
        const a = (this._value.min - this._boundMin) / span;
        const b = (this._value.max - this._boundMin) / span;
        const left = Math.min(a, b) * 100;
        const width = Math.abs(b - a) * 100;
        this.$sliderFill.style.left = left + '%';
        this.$sliderFill.style.width = width + '%';
        this.$thumbMin.style.left = (a * 100) + '%';
        this.$thumbMax.style.left = (b * 100) + '%';
        this.$valueDisplay.textContent =
            `${this._value.min.toFixed(this._decimals)} / ${this._value.max.toFixed(this._decimals)}`;
    }

    reset() {
        if (this.$sliderFill) {
            this.$sliderFill.style.transition = 'left 0.15s ease-out, width 0.15s ease-out';
        }
        this.value({ min: this._initialValue.min, max: this._initialValue.max });
        if (this.$sliderFill) {
            setTimeout(() => {
                this.$sliderFill.style.transition = '';
            }, 150);
        }
        return this;
    }
}

// --- GradientController ---
/**
 * Gradient stop editor. Value: [{ offset: 0..1, color: '#rrggbb' }, ...]
 */
class GradientController extends Controller {
    constructor(parent, name, value) {
        const normalized = Utils.normalizeGradient(value);
        super(parent, name, normalized, 'gradient');
        this._initialValue = Utils.cloneGradient(normalized);
        this._value = Utils.cloneGradient(normalized);
        this._dragIndex = -1;
        this._dragColor = null;
        this._resetTween = { value: 0 };

        this.$canvas = document.createElement('canvas');
        this.$canvas.classList.add('gradient-bar');
        this.$canvas.setAttribute('aria-label', name || 'Gradient');
        this.$widget.appendChild(this.$canvas);
        this._ctx = this.$canvas.getContext('2d');

        this.$colorInput = document.createElement('input');
        this.$colorInput.type = 'color';
        this.$colorInput.classList.add('gradient-color-input');
        this.$colorInput.tabIndex = -1;
        this.$widget.appendChild(this.$colorInput);

        this.$colorInput.addEventListener('input', () => {
            if (this._editIndex < 0) return;
            this._value[this._editIndex].color = Utils.colorToHex(this.$colorInput.value);
            this._callOnChange();
            this.updateDisplay();
        });
        this._editIndex = -1;

        this._onPointerMove = (e) => {
            if (this._dragIndex < 0) return;
            e.preventDefault();
            this._moveStop(e);
        };
        this._onPointerUp = () => {
            this._dragIndex = -1;
            this._dragColor = null;
            document.removeEventListener('mousemove', this._onPointerMove);
            document.removeEventListener('touchmove', this._onPointerMove);
            document.removeEventListener('mouseup', this._onPointerUp);
            document.removeEventListener('touchend', this._onPointerUp);
            document.removeEventListener('touchcancel', this._onPointerUp);
        };

        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            SimpleTweener.remove(this._resetTween);
            const idx = this._hitStop(e);
            if (idx >= 0) {
                this._dragIndex = idx;
                this._dragColor = this._value[idx].color;
                this._editIndex = idx;
                this.$colorInput.value = Utils.colorToHex(this._value[idx].color);
                document.addEventListener('mousemove', this._onPointerMove);
                document.addEventListener('touchmove', this._onPointerMove, { passive: false });
                document.addEventListener('mouseup', this._onPointerUp);
                document.addEventListener('touchend', this._onPointerUp);
                document.addEventListener('touchcancel', this._onPointerUp);
            } else {
                // Add stop at click position (max 8)
                if (this._value.length < 8) {
                    const offset = this._offsetFromPointer(e);
                    const color = this._sampleColor(offset);
                    this._value.push({ offset, color });
                    this._value = Utils.normalizeGradient(this._value);
                    this._callOnChange();
                    this.updateDisplay();
                }
            }
        };

        this.$canvas.addEventListener('mousedown', start);
        this.$canvas.addEventListener('touchstart', start, { passive: false });
        this.$canvas.addEventListener('dblclick', (e) => {
            e.preventDefault();
            const idx = this._hitStop(e);
            if (idx < 0) return;
            this._editIndex = idx;
            this.$colorInput.value = Utils.colorToHex(this._value[idx].color);
            this.$colorInput.click();
        });

        requestAnimationFrame(() => this.updateDisplay());
    }

    _isLightTheme() {
        const root = this.parent && this.parent.root;
        return !!(root && root._theme === 'light');
    }

    _barMetrics(cssW, cssH) {
        const padX = 10;
        const barH = 22;
        const barY = 10;
        const handleY = barY + barH + 12;
        const labelY = handleY + 14;
        return {
            padX,
            barH,
            barY,
            barW: cssW - padX * 2,
            barX: padX,
            handleY,
            labelY,
        };
    }

    _offsetFromPointer(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x } = Utils.getPointerClient(e);
        const m = this._barMetrics(rect.width, rect.height);
        return Math.min(1, Math.max(0, (x - rect.left - m.barX) / m.barW));
    }

    _hitStop(e) {
        const rect = this.$canvas.getBoundingClientRect();
        const { x: clientX, y: clientY } = Utils.getPointerClient(e);
        const m = this._barMetrics(rect.width, rect.height);
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const r = 12;
        let best = -1;
        let bestD = r;
        for (let i = 0; i < this._value.length; i++) {
            const sx = m.barX + this._value[i].offset * m.barW;
            const sy = m.handleY;
            const d = Math.hypot(px - sx, py - sy);
            if (d <= bestD) {
                bestD = d;
                best = i;
            }
        }
        return best;
    }

    _moveStop(e) {
        if (this._dragIndex < 0) return;

        const rect = this.$canvas.getBoundingClientRect();
        const { y: clientY } = Utils.getPointerClient(e);
        const m = this._barMetrics(rect.width, rect.height);
        const py = clientY - rect.top;

        // Drag far from the handle row → remove stop (keep at least 2).
        if (this._value.length > 2 && Math.abs(py - m.handleY) > 28) {
            this._value.splice(this._dragIndex, 1);
            this._value = Utils.normalizeGradient(this._value);
            this._dragIndex = -1;
            this._dragColor = null;
            this._callOnChange();
            this.updateDisplay();
            return;
        }

        const color = this._dragColor || this._value[this._dragIndex].color;
        this._value[this._dragIndex].offset = this._offsetFromPointer(e);
        this._value = Utils.normalizeGradient(this._value);

        const off = this._offsetFromPointer(e);
        let best = -1;
        let bestD = Infinity;
        for (let i = 0; i < this._value.length; i++) {
            const sameColor = Utils.colorToHex(this._value[i].color) === Utils.colorToHex(color);
            const d = Math.abs(this._value[i].offset - off) + (sameColor ? 0 : 0.5);
            if (d < bestD) {
                bestD = d;
                best = i;
            }
        }
        this._dragIndex = best;
        this._callOnChange();
        this.updateDisplay();
    }

    _sampleColor(offset) {
        const stops = this._value;
        if (!stops.length) return '#ffffff';
        if (offset <= stops[0].offset) return stops[0].color;
        if (offset >= stops[stops.length - 1].offset) return stops[stops.length - 1].color;
        for (let i = 0; i < stops.length - 1; i++) {
            const a = stops[i];
            const b = stops[i + 1];
            if (offset >= a.offset && offset <= b.offset) {
                const t = (offset - a.offset) / Math.max(1e-6, b.offset - a.offset);
                return Utils.lerpHex(a.color, b.color, t);
            }
        }
        return stops[stops.length - 1].color;
    }

    value(next) {
        if (next !== undefined) {
            SimpleTweener.remove(this._resetTween);
            this._value = Utils.normalizeGradient(next);
            this._callOnChange();
            this.updateDisplay();
            return this;
        }
        return Utils.cloneGradient(this._value);
    }

    updateDisplay() {
        const canvas = this.$canvas;
        const ctx = this._ctx;
        if (!canvas || !ctx || !canvas.clientWidth) return;

        const dpr = Utils.canvasDpr();
        const cssW = Math.max(1, Math.round(canvas.clientWidth));
        const cssH = Math.max(72, Math.round(canvas.clientHeight || 76));
        if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
            canvas.width = cssW * dpr;
            canvas.height = cssH * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const light = this._isLightTheme();
        ctx.clearRect(0, 0, cssW, cssH);

        const m = this._barMetrics(cssW, cssH);
        const grad = ctx.createLinearGradient(m.barX, 0, m.barX + m.barW, 0);
        for (const s of this._value) {
            grad.addColorStop(Math.min(1, Math.max(0, s.offset)), s.color);
        }

        // Checkerboard under translucent colors (clipped to bar)
        ctx.save();
        const r = 6;
        const x = m.barX;
        const y = m.barY;
        const w = m.barW;
        const h = m.barH;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.clip();

        const cell = 6;
        for (let yy = 0; yy < h; yy += cell) {
            for (let xx = 0; xx < w; xx += cell) {
                const on = ((xx / cell) + (yy / cell)) % 2 === 0;
                ctx.fillStyle = on
                    ? (light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)')
                    : (light ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)');
                ctx.fillRect(x + xx, y + yy, cell, cell);
            }
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.strokeStyle = light ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const fontSize = Math.max(8, Math.min(10, cssW * 0.035));
        for (const s of this._value) {
            const sx = m.barX + s.offset * m.barW;
            const sy = m.handleY;

            ctx.beginPath();
            ctx.arc(sx, sy, 6, 0, Math.PI * 2);
            ctx.fillStyle = s.color;
            ctx.fill();
            ctx.strokeStyle = light ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.font = `400 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = light ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.45)';
            ctx.fillText(Utils.formatCompactNumber(s.offset), sx, m.labelY);
        }
    }

    reset() {
        SimpleTweener.remove(this._resetTween);
        // Snap offsets/colors toward initial (lerp hex + offset)
        const from = Utils.cloneGradient(this._value);
        const to = Utils.cloneGradient(this._initialValue);
        // If stop counts differ, hard reset
        if (from.length !== to.length) {
            this.value(to);
            return this;
        }
        this._resetTween.value = 0;
        SimpleTweener.to(
            this._resetTween,
            { value: 1 },
            Utils.POSE_RESET_MS,
            (t) => {
                const next = [];
                for (let i = 0; i < to.length; i++) {
                    next.push({
                        offset: from[i].offset + (to[i].offset - from[i].offset) * t,
                        color: Utils.lerpHex(from[i].color, to[i].color, t),
                    });
                }
                this._value = Utils.normalizeGradient(next);
                this._callOnChange();
                this.updateDisplay();
            },
            () => {
                this._value = Utils.cloneGradient(to);
                this._callOnChange();
                this.updateDisplay();
            },
            Effects.easeInOutCubic,
        );
        return this;
    }
}


class Folder {
    /**
     * @param {Folder|DHGui} parent
     * @param {string} name
     * @param {object} [boundData] - Optional live data object to copy from this folder
     */
    constructor(parent, name, boundData = null) {
        this.parent = parent;
        this.root = parent.root; // Reference to root DHGui instance
        this._name = name;
        this._closed = true; // Folders are closed by default
        this._hidden = false;
        this._boundData = boundData && typeof boundData === 'object' ? boundData : null;
        this.controllers = [];
        this.folders = [];

        // Calculate nesting level
        this._nestingLevel = this._calculateNestingLevel();

        this.$el = document.createElement('div');
        this.$el.classList.add('folder');
        this.$el.classList.add(`_level-${this._nestingLevel}`);

        this.$title = document.createElement('div');
        this.$title.classList.add('folder-title');

        // Create triangle icon
        this.$triangle = document.createElement('button');
        this.$triangle.type = 'button';
        this.$triangle.classList.add('triangle');
        this.$triangle.tabIndex = -1;
        this.$triangle.title = 'Toggle folder';
        this.$triangle.setAttribute('aria-label', 'Toggle folder');
        this.$title.appendChild(this.$triangle);

        // Add title text (wrapped in span for text truncation)
        const titleTextSpan = document.createElement('span');
        titleTextSpan.textContent = name;
        titleTextSpan.classList.add('folder-title-text');
        this.$title.appendChild(titleTextSpan);

        // Copy folder data (hover-revealed)
        this.$copyBtn = document.createElement('button');
        this.$copyBtn.type = 'button';
        this.$copyBtn.classList.add('folder-copy');
        this.$copyBtn.tabIndex = -1;
        this.$copyBtn.title = 'Copy folder data';
        this.$copyBtn.setAttribute('aria-label', 'Copy folder data');
        this.$copyBtn.innerHTML = ICON_FOLDER_COPY;
        this.$copyBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            this.copyData();
        });
        this.$title.appendChild(this.$copyBtn);

        // Reset folder controllers (hover-revealed)
        this.$resetBtn = document.createElement('button');
        this.$resetBtn.type = 'button';
        this.$resetBtn.classList.add('folder-copy', 'folder-reset');
        this.$resetBtn.tabIndex = -1;
        this.$resetBtn.title = 'Reset folder';
        this.$resetBtn.setAttribute('aria-label', 'Reset folder');
        this.$resetBtn.innerHTML = ICON_RESET;
        this.$resetBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            this.reset();
            flashResetButton(this.$resetBtn);
        });
        this.$title.appendChild(this.$resetBtn);

        this.$title.addEventListener('click', (e) => {
            // Don't toggle if we were scrolling
            // Find root DHGui instance
            let root = this.parent;
            while (root && root.constructor.name === 'Folder') {
                root = root.parent;
            }
            if (root && root._wasScrolling) {
                return;
            }

            // Don't toggle if any input is focused
            const activeInput = document.activeElement;
            if (activeInput && (
                activeInput.classList.contains('slider-input') ||
                activeInput.classList.contains('_color') ||
                (activeInput.tagName === 'INPUT' && activeInput.type === 'text' && activeInput.closest('.controller._color'))
            )) {
                e.preventDefault();
                e.stopPropagation();
                activeInput.blur();
                return;
            }
            this.toggle();
        });

        this.$children = document.createElement('div');
        this.$children.classList.add('folder-children');

        this.$el.appendChild(this.$title);
        this.$el.appendChild(this.$children);

        // Set initial closed state (no animation)
        this.$el.classList.add('_closed');
        this.$children.style.display = 'none';

        if (this.parent) {
            this.parent.folders.push(this);
            this.parent.$children.appendChild(this.$el);
        }

        this.updateDisplay();
    }

    _calculateNestingLevel() {
        let level = 0;
        let current = this.parent;
        while (current && current.constructor.name === 'Folder') {
            level++;
            current = current.parent;
        }
        return level;
    }

    /**
     * Creates a nested folder
     * @param {string} name - Folder name
     * @param {object} [boundData] - Optional live data object for the copy button
     * @returns {Folder} - Returns the created Folder instance
     */
    folder(name, boundData = null) {
        return new Folder(this, name, boundData);
    }

    /**
     * Bind a live data object to this folder (used by the copy button).
     * @param {object|null} data
     * @returns {Folder}
     */
    bind(data) {
        this._boundData = data && typeof data === 'object' ? data : null;
        return this;
    }

    /**
     * Snapshot of folder data: bound object if set, otherwise values collected from controllers.
     * @returns {object}
     */
    getDataObject() {
        if (this._boundData && typeof this._boundData === 'object') {
            try {
                return JSON.parse(JSON.stringify(this._boundData));
            } catch {
                return { ...this._boundData };
            }
        }
        return this._collectControllerData();
    }

    /**
     * @returns {object}
     */
    _collectControllerData() {
        const obj = {};
        this.controllers.forEach((controller) => {
            if (
                controller._type === 'button' ||
                controller._type === 'canvas' ||
                controller._type === 'text' ||
                controller._type === 'image'
            ) {
                return;
            }
            if (controller._name == null || controller._name === '') return;
            obj[controller._name] = controller._value;
        });
        this.folders.forEach((folder) => {
            obj[folder._name] = folder.getDataObject();
        });
        return obj;
    }

    /**
     * Copy this folder's data object to the clipboard (JS object literal).
     * @returns {boolean}
     */
    copyData() {
        let text = '{}';
        try {
            text = Utils.formatJsDataValue(this.getDataObject());
        } catch {
            return false;
        }
        const done = () => {
            if (!this.$copyBtn) return;
            this.$copyBtn.classList.add('_copied');
            this.$copyBtn.title = 'Copied!';
            window.setTimeout(() => {
                this.$copyBtn.classList.remove('_copied');
                this.$copyBtn.title = 'Copy folder data';
            }, 900);
        };

        // Sync copy while the click is still a user gesture. Async clipboard.writeText
        // often rejects from a closed shadow root / unfocused canvas, and a .catch()
        // fallback is too late for execCommand.
        const syncOk = this._copyDataFallback(text);
        if (syncOk) {
            done();
            return true;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => {});
            return true;
        }
        return false;
    }

    /**
     * @param {string} text
     * @returns {boolean}
     */
    _copyDataFallback(text) {
        return Utils.copyTextSync(this.root?.shadowRoot || document.body, text);
    }

    /**
     * Creates an integer controller (slider with number input)
     * @param {string} name - Controller name/label
     * @param {number} value - Initial value (default: 0)
     * @param {number} min - Minimum value (optional)
     * @param {number} max - Maximum value (optional)
     * @returns {IntController} - Returns the created IntController instance
     */
    int(name, value = 0, min, max) {
        return new IntController(this, name, value, min, max);
    }

    /**
     * Creates a float controller (slider with number input)
     * @param {string} name - Controller name/label
     * @param {number} value - Initial value (default: 0)
     * @param {number} min - Minimum value (optional)
     * @param {number} max - Maximum value (optional)
     * @returns {FloatController} - Returns the created FloatController instance
     */
    float(name, value = 0, min, max) {
        return new FloatController(this, name, value, min, max);
    }

    /**
     * Creates a color controller (color picker with hex input)
     * @param {string} name - Controller name/label
     * @param {string} value - Initial color value in hex format (default: '#ffffff')
     * @returns {ColorController} - Returns the created ColorController instance
     */
    color(name, value = '#ffffff') {
        return new ColorController(this, name, value);
    }

    /**
     * Creates a button controller
     * @param {string} name - Button label
     * @param {Function} callback - Function to call when button is clicked
     * @returns {ButtonController} - Returns the created ButtonController instance
     */
    button(name, callback) {
        return new ButtonController(this, name, callback);
    }

    /**
     * Creates a select controller (dropdown)
     * @param {string} name - Controller name/label
     * @param {Array|Object} values - Array of values or object with key-value pairs
     * @param {*} [selectedValue] - Initial selected value. If not provided or not found in values, first element will be used
     * @returns {SelectController} - Returns the created SelectController instance
     */
    select(name, values, selectedValue) {
        return new SelectController(this, name, values, selectedValue);
    }

    /**
     * Creates a checkbox controller
     * @param {string} name - Controller name/label
     * @param {boolean} value - Initial checked state (default: false)
     * @returns {CheckboxController} - Returns the created CheckboxController instance
     */
    checkbox(name, value = false) {
        return new CheckboxController(this, name, value);
    }

    /**
     * Creates a text display controller (read-only)
     * @param {string} value - Text to display (default: '')
     * @returns {TextController} - Returns the created TextController instance
     */
    text(value = '') {
        return new TextController(this, value);
    }

    /**
     * Creates an image display controller (read-only)
     * @param {string|HTMLImageElement} src - Image URL or reference to HTMLImageElement
     * @returns {ImageController} - Returns the created ImageController instance
     */
    image(src) {
        return new ImageController(this, src);
    }

    /**
     * Live HTMLCanvasElement preview (same layout as image()).
     * @param {HTMLCanvasElement} canvas
     * @returns {CanvasController}
     */
    canvas(canvas) {
        return new CanvasController(this, canvas);
    }

    /**
     * 2D pose pad (unit square 0..1). Value: { x, y }.
     * @param {string} name
     * @param {{ x?: number, y?: number }} [value]
     * @returns {Pose2DController}
     */
    pose2d(name, value = { x: 0.5, y: 0.5 }) {
        return new Pose2DController(this, name, value);
    }

    /**
     * 3D orientation cube. Value: unit quaternion { x, y, z, w }.
     * @param {string} name
     * @param {{ x?: number, y?: number, z?: number, w?: number }} [value]
     * @returns {Pose3DController}
     */
    pose3d(name, value = { x: 0, y: 0, z: 0, w: 1 }) {
        return new Pose3DController(this, name, value);
    }

    /**
     * Angle dial. Value: radians in [0, 2π); 0 = +X, counterclockwise.
     * @param {string} name
     * @param {number} [value=0]
     * @returns {AngleController}
     */
    angle(name, value = 0) {
        return new AngleController(this, name, value);
    }

    /**
     * Joystick pad (unit disk). Value: { x, y } in [-1, 1], clamped to circle.
     * @param {string} name
     * @param {{ x?: number, y?: number }} [value]
     * @returns {JoystickController}
     */
    joystick(name, value = { x: 0, y: 0 }) {
        return new JoystickController(this, name, value);
    }

    /**
     * Cubic-bezier easing editor. Value: { x1, y1, x2, y2 } (CSS cubic-bezier).
     * @param {string} name
     * @param {{ x1?: number, y1?: number, x2?: number, y2?: number }} [value]
     * @returns {BezierController}
     */
    bezier(name, value = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }) {
        return new BezierController(this, name, value);
    }

    /**
     * Dual-thumb range. Value: { min, max } within [boundMin, boundMax].
     * @param {string} name
     * @param {{ min?: number, max?: number }} [value]
     * @param {number} [boundMin=0]
     * @param {number} [boundMax=1]
     * @returns {RangeController}
     */
    range(name, value = { min: 0.25, max: 0.75 }, boundMin = 0, boundMax = 1) {
        return new RangeController(this, name, value, boundMin, boundMax);
    }

    /**
     * Gradient stops editor. Value: [{ offset, color }, ...].
     * @param {string} name
     * @param {{ offset: number, color: string }[]} [value]
     * @returns {GradientController}
     */
    gradient(name, value) {
        return new GradientController(this, name, value);
    }

    /**
     * After children become visible: remeasure viewport + canvas-backed controllers.
     * Canvas pads init while display:none fall back to a tiny buffer and look stretched
     * until redrawn at the real layout size.
     */
    _onChildrenShown() {
        if (!this.root) return;
        if (typeof this.root.constrainToViewport === 'function') {
            this.root.constrainToViewport();
        }
        if (typeof this.root._refreshCanvasControllers === 'function') {
            this.root._refreshCanvasControllers(this);
        }
    }

    /**
     * Scrolls the panel so this folder (its title and freshly opened content) fits into
     * the visible part of the scroll area. Does nothing when it already fits.
     */
    _scrollIntoView() {
        const root = this.root;
        const scroller = root && root.$children;
        if (!scroller || !this.$el) return;
        if (!scroller.clientHeight) return;
        const view = scroller.getBoundingClientRect();
        const el = this.$el.getBoundingClientRect();
        if (el.height <= 0) return;
        let delta = 0;
        if (el.bottom > view.bottom) {
            // Fits the viewport: align the bottom edge; taller than the viewport: align the top
            delta = el.height <= view.height ? el.bottom - view.bottom : el.top - view.top;
        } else if (el.top < view.top) {
            delta = el.top - view.top;
        }
        if (Math.abs(delta) < 1) return;
        const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const top = Math.max(0, Math.min(maxScroll, scroller.scrollTop + delta));
        if (Math.abs(top - scroller.scrollTop) < 1) return;
        scroller.scrollTo({ top, behavior: 'smooth' });
    }

    /**
     * Toggles folder expand/collapse
     */
    toggle() {
        this._closed = !this._closed;
        if (this._closed) {
            this.$el.classList.add('_closed');
            Effects.slideUp(this.$children);
        } else {
            this.$el.classList.remove('_closed');
            Effects.slideDown(this.$children, () => {
                this._onChildrenShown();
                this._scrollIntoView();
            });
            requestAnimationFrame(() => this._onChildrenShown());
        }
    }

    /**
     * Expands the folder (opens it if closed)
     * @param {boolean} [scrollIntoView=true] - Scroll the panel so the folder fits; pass false for bulk expansion
     * @returns {Folder} - Returns this for chaining
     */
    expand(scrollIntoView = true) {
        if (this._closed) {
            this._closed = false;
            this.$el.classList.remove('_closed');
            Effects.slideDown(this.$children, () => {
                this._onChildrenShown();
                if (scrollIntoView) this._scrollIntoView();
            });
            requestAnimationFrame(() => this._onChildrenShown());
        }
        return this;
    }

    /**
     * Collapses the folder (closes it if open)
     * @returns {Folder} - Returns this for chaining
     */
    collapse() {
        if (!this._closed) {
            this._closed = true;
            this.$el.classList.add('_closed');
            Effects.slideUp(this.$children);
        }
        return this;
    }

    /**
     * Opens the folder instantly (without animation)
     * @returns {Folder} - Returns this for chaining
     */
    open() {
        if (this._closed) {
            this._closed = false;
            this.$el.classList.remove('_closed');
            this.$children.style.display = '';
            this._onChildrenShown();
            this._scrollIntoView();
            requestAnimationFrame(() => this._onChildrenShown());
        }
        return this;
    }

    /**
     * Closes the folder instantly (without animation)
     * @returns {Folder} - Returns this for chaining
     */
    close() {
        if (!this._closed) {
            this._closed = true;
            this.$el.classList.add('_closed');
            this.$children.style.display = 'none';
        }
        return this;
    }

    /**
     * Expands this folder and all nested folders
     */
    expandAll() {
        this._closed = false;
        this.$el.classList.remove('_closed');
        Effects.slideDown(this.$children, () => this._onChildrenShown());
        requestAnimationFrame(() => this._onChildrenShown());
        this.folders.forEach(folder => folder.expandAll());
    }

    /**
     * Collapses this folder and all nested folders
     */
    collapseAll() {
        this._closed = true;
        this.$el.classList.add('_closed');
        Effects.slideUp(this.$children);
        this.folders.forEach(folder => folder.collapseAll());
    }

    /**
     * Briefly flashes a highlight on the folder title (3 pulses)
     * @returns {Folder}
     */
    highlight() {
        const el = this.$title || this.$el;
        if (!el) return this;
        el.classList.remove('_highlight');
        void el.offsetWidth;
        el.classList.add('_highlight');
        if (this._highlightTimer) clearTimeout(this._highlightTimer);
        this._highlightTimer = setTimeout(() => {
            el.classList.remove('_highlight');
            this._highlightTimer = null;
        }, 1500);
        return this;
    }

    /**
     * Shows the folder
     * @returns {Folder} - Returns this for chaining
     */
    show() {
        this._hidden = false;
        this.$el.style.display = '';
        return this;
    }

    /**
     * Hides the folder
     * @returns {Folder} - Returns this for chaining
     */
    hide() {
        this._hidden = true;
        this.$el.style.display = 'none';
        return this;
    }

    /**
     * Removes all controllers and nested folders
     */
    clear() {
        this.controllers.forEach(controller => controller.destroy());
        this.folders.forEach(folder => folder.destroy());
        this.controllers = [];
        this.folders = [];
    }

    /**
     * Resets all controllers in this folder (and nested folders) to their initial values
     * @returns {Folder} - Returns this for chaining
     */
    reset() {
        this.controllers.forEach(controller => {
            if (controller.reset) {
                controller.reset();
            }
        });
        this.folders.forEach(folder => folder.reset());
        return this;
    }

    /**
     * Destroys the folder and removes it from the DOM
     */
    destroy() {
        this.clear();
        if (this.parent) {
            const index = this.parent.folders.indexOf(this);
            if (index > -1) {
                this.parent.folders.splice(index, 1);
            }
        }
        if (this.$el.parentNode) {
            this.$el.parentNode.removeChild(this.$el);
        }
    }

    /**
     * Updates the folder display state (open/closed)
     */
    updateDisplay() {
        // Update display and closed class based on closed state
        if (this._closed) {
            this.$el.classList.add('_closed');
            this.$children.style.display = 'none';
        } else {
            this.$el.classList.remove('_closed');
            this.$children.style.display = '';
        }
    }

    /**
     * Exports controller values and nested folder structure to JSON
     * @returns {Object} - Object containing controllers and folders data
     */
    exportJSON() {
        const data = {
            controllers: {},
            folders: {}
        };
        this.controllers.forEach((controller) => {
            if (controller._type === 'canvas') return;
            data.controllers[controller._name] = controller._value;
        });
        this.folders.forEach(folder => {
            data.folders[folder._name] = folder.exportJSON();
        });
        return data;
    }

    /**
     * Loads controller values and nested folders from a JSON object
     * @param {Object} data - Object containing controllers and folders data
     * @returns {Folder} - Returns this for chaining
     */
    loadJSON(data) {
        if (data.controllers) {
            this.controllers.forEach(controller => {
                if (controller._type === 'canvas') return;
                if (data.controllers[controller._name] !== undefined) {
                    controller.value(data.controllers[controller._name]);
                }
            });
        }
        if (data.folders) {
            this.folders.forEach(folder => {
                if (data.folders[folder._name]) {
                    folder.loadJSON(data.folders[folder._name]);
                }
            });
        }
        return this;
    }

    /**
     * Import object structure and create GUI controls automatically
     * @param {Object} obj - Object to import
     * @param {Object} options - Options for import
     * @param {Function} options.filter - Filter function to skip properties (key, value, obj) => boolean
     * @returns {Folder} - Returns this folder for chaining
     */
    import(obj, options = {}) {
        if (!obj || typeof obj !== 'object') {
            console.warn('Folder.import: Invalid object provided');
            return this;
        }

        const filter = options.filter || ((key, value) => {
            // Skip private properties (starting with _)
            if (key.startsWith('_')) return false;
            return true;
        });

        const importRecursive = (target, source, parentFolder) => {
            for (const key in source) {
                if (!source.hasOwnProperty(key)) continue;

                const value = source[key];

                // Apply filter
                if (!filter(key, value, source)) continue;

                // Handle different types
                if (typeof value === 'function') {
                    // Create button for functions
                    parentFolder.button(key, () => {
                        value.call(target);
                    });
                } else if (Utils.tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
                } else if (Utils.tryCreatePose3dController(parentFolder, target, key, value)) {
                    // Orientation quaternion { x, y, z, w }
                } else if (Utils.tryCreatePose2dController(parentFolder, target, key, value)) {
                    // Unit pose { x, y }
                } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    // Check if it's a plain object (not Date, RegExp, etc.)
                    if (value.constructor === Object) {
                        // Create folder for nested objects
                        const folder = parentFolder.folder(key, value);
                        importRecursive(target[key], value, folder);
                    }
                } else if (typeof value === 'number') {
                    // Determine if it's an integer or float
                    const isInteger = Number.isInteger(value);

                    // Calculate min/max based on value magnitude
                    let min, max;
                    const absValue = Math.abs(value);

                    if (absValue === 0) {
                        // Zero value - default range
                        min = -1;
                        max = 1;
                    } else if (absValue < 1) {
                        // Value in range 0-1 (e.g., 0.5, 0.75)
                        min = -1;
                        max = 1;
                    } else if (absValue < 10) {
                        // Value in range 1-10 (e.g., 5, 7.5)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else if (absValue < 100) {
                        // Value in range 10-100 (e.g., 50, 75)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else {
                        // Large values - use order of magnitude
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 5;
                        max = order * 5;
                    }

                    if (isInteger) {
                        const controller = parentFolder.int(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                } else if (typeof value === 'string') {
                    // Skip non-color strings (no string controller available)
                    console.debug(`Folder.import: Skipping string property "${key}" (not a color)`);
                } else if (Array.isArray(value)) {
                    // Create select controller for arrays
                    const controller = parentFolder.select(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                }
            }
        };

        // Start import from this folder
        importRecursive(obj, obj, this);

        return this;
    }
}

// --- DHGui ---

class DHGui {
    /**
     * Creates a new DHGui panel instance
     * @param {string} title - Panel title (default: 'DHGui')
     * @param {HTMLElement} container - Container element to append panel to (default: document.body)
     * @param {Object} [options] - Panel options
     * @param {number} [options.width=280] - Initial panel width in pixels
     * @param {boolean} [options.searchEnabled=true] - Show search icon in the title bar
     * @param {number} [options.searchZIndex=2147483000] - z-index of the search overlay host
     * @param {boolean} [options.allowLocalSave=true] - Show the save icon in the title bar (copies all panel data to the clipboard)
     * @param {boolean} [options.autoSaveToLocalStorage=false] - Save changes to localStorage automatically and restore them at start
     * @param {string} [options.localStorageKey='DHGuiStorage'] - localStorage key for auto-save and saveLocal()/loadLocal()
     * @param {'toggle'|'dark'|'light'} [options.theme='toggle'] - Theme mode: toggle button, or fixed dark/light
     */
    constructor(title = 'DHGui', container = document.body, options = {}) {
        if (typeof options === 'number') {
            options = { width: options };
        }
        this._title = title;
        this._container = container;
        this._width = options.width !== undefined ? options.width : 280;
        this._searchEnabled = options.searchEnabled !== false;
        this._searchZIndex = options.searchZIndex !== undefined ? options.searchZIndex : 2147483000;
        this._allowLocalSave = options.allowLocalSave !== false;
        this._autoSaveToLocalStorage = options.autoSaveToLocalStorage === true;
        this._localStorageKey =
            typeof options.localStorageKey === 'string' && options.localStorageKey.trim()
                ? options.localStorageKey
                : DEFAULT_LOCAL_STORAGE_KEY;
        this._localSaveTimer = null;
        this._localApplying = false;
        this._localData = null;
        if (this._autoSaveToLocalStorage) {
            this._localData = this._readStoredLocal();
        }
        this._search = null;
        this._hidden = false;
        this._closed = true; // Panel starts collapsed

        const themeOpt = options.theme;
        if (themeOpt === 'dark' || themeOpt === 'light') {
            this._themeMode = themeOpt;
            this._theme = themeOpt;
            this._themeToggleEnabled = false;
        } else {
            this._themeMode = 'toggle';
            this._theme = 'dark';
            this._themeToggleEnabled = true;
        }
        this.root = this; // Reference to root DHGui instance
        this.controllers = [];
        this.folders = [];
        this.activeInput = null; // Track active input element for outside click handling

        // Create DOM structure (host element)
        this.$el = document.createElement('div');
        this.$el.classList.add('dh-gui');
        if (this._theme === 'light') {
            this.$el.classList.add('_theme-light');
        }

        // Create Shadow Root for style isolation
        this.shadowRoot = this.$el.attachShadow({ mode: 'closed' });

        // Add copyright comment to shadow root (will be first element)
        const copyrightComment = document.createComment('© 2026 Michael Chistyakov https://michaelchistyakov.com');
        this.shadowRoot.appendChild(copyrightComment);

        // Inject styles into shadow root (after copyright comment)
        this._injectStyles();

        this.$title = document.createElement('div');
        this.$title.classList.add('title');
        if (this._searchEnabled) {
            this.$title.classList.add('_has-search');
        }
        if (this._themeToggleEnabled) {
            this.$title.classList.add('_has-theme');
        }
        if (this._allowLocalSave) {
            this.$title.classList.add('_has-save');
        }

        // Create triangle icon
        this.$triangle = document.createElement('button');
        this.$triangle.type = 'button';
        this.$triangle.classList.add('triangle');
        this.$triangle.tabIndex = -1;
        this.$triangle.title = 'Toggle panel';
        this.$triangle.setAttribute('aria-label', 'Toggle panel');
        this.$title.appendChild(this.$triangle);

        // Add title text (wrapped in span for text truncation)
        const titleTextSpan = document.createElement('span');
        titleTextSpan.textContent = title;
        titleTextSpan.classList.add('title-text');
        this.$title.appendChild(titleTextSpan);

        // Optional copy button: copies all panel data to the clipboard (same icon as folder copy)
        if (this._allowLocalSave) {
            this.$localSave = document.createElement('button');
            this.$localSave.type = 'button';
            this.$localSave.classList.add('title-icon', 'local-save');
            this.$localSave.tabIndex = -1;
            this.$localSave.title = 'Copy all data';
            this.$localSave.setAttribute('aria-label', 'Copy all data');
            this.$localSave.innerHTML = ICON_FOLDER_COPY;
            this.$localSave.addEventListener('click', (e) => {
                e.stopPropagation();
                this.copyData();
            });
            this.$title.appendChild(this.$localSave);
        } else {
            this.$localSave = null;
        }

        // Panel reset button: restores every controller to its initial value
        this.$panelReset = document.createElement('button');
        this.$panelReset.type = 'button';
        this.$panelReset.classList.add('title-icon', 'panel-reset');
        this.$panelReset.tabIndex = -1;
        this.$panelReset.title = 'Reset panel';
        this.$panelReset.setAttribute('aria-label', 'Reset panel');
        this.$panelReset.innerHTML = ICON_RESET;
        this.$panelReset.addEventListener('click', (e) => {
            e.stopPropagation();
            this.reset();
            flashResetButton(this.$panelReset);
        });
        this.$title.appendChild(this.$panelReset);

        // Optional search button
        if (this._searchEnabled) {
            this.$searchToggle = document.createElement('button');
            this.$searchToggle.type = 'button';
            this.$searchToggle.classList.add('title-icon', 'search-toggle');
            this.$searchToggle.tabIndex = -1;
            this.$searchToggle.title = 'Search';
            this.$searchToggle.setAttribute('aria-label', 'Search');
            this.$searchToggle.innerHTML = ICON_SEARCH;
            this.$searchToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openSearch();
            });
            this.$title.appendChild(this.$searchToggle);
        } else {
            this.$searchToggle = null;
        }

        // Optional theme toggle button (hidden for fixed theme modes)
        if (this._themeToggleEnabled) {
            this.$themeToggle = document.createElement('button');
            this.$themeToggle.type = 'button';
            this.$themeToggle.classList.add('title-icon', 'theme-toggle');
            this.$themeToggle.tabIndex = -1;
            this.$themeToggle.title = 'Switch to light theme';
            this.$themeToggle.setAttribute('aria-label', 'Switch to light theme');
            this.$themeToggle.innerHTML = ICON_THEME;
            this.$themeToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleTheme();
            });
            this.$title.appendChild(this.$themeToggle);
        } else {
            this.$themeToggle = null;
        }

        // Create wrapper for content (to disable pointer-events during interactions)
        this.$wrapper = document.createElement('div');
        this.$wrapper.classList.add('wrapper');

        this.$children = document.createElement('div');
        this.$children.classList.add('children');

        // Create gradient masks for scroll indicators
        this.$scrollMaskTop = document.createElement('div');
        this.$scrollMaskTop.classList.add('scroll-mask', '_top');

        this.$scrollMaskBottom = document.createElement('div');
        this.$scrollMaskBottom.classList.add('scroll-mask', '_bottom');

        // Add all content to wrapper (title, children, scroll masks)
        this.$wrapper.appendChild(this.$title);
        this.$wrapper.appendChild(this.$children);
        this.$wrapper.appendChild(this.$scrollMaskTop);
        this.$wrapper.appendChild(this.$scrollMaskBottom);

        this.shadowRoot.appendChild(this.$wrapper);

        // Setup drag and resize
        this._setupDrag();
        this._setupResize();
        this._setupScrollMasks();
        this._setupDragToScroll();
        this._setupTouchAndWheelGuards();

        // Set initial width for wrapper (clamped for narrow viewports)
        // Compact: half the viewport, but never below MIN_WIDTH.
        const initialWidth = this._isCompactViewport()
            ? Math.max(MIN_WIDTH, this._viewportSize().width * 0.5)
            : this._width;
        this._width = this._clampWidthValue(initialWidth);
        this.$wrapper.style.width = this._width + 'px';
        this._syncCompactMode();

        // Single panel ResizeObserver: scroll masks + canvas controllers + compact density.
        this._resizeRaf = null;
        if (typeof ResizeObserver !== 'undefined') {
            this._resizeObserver = new ResizeObserver(() => {
                if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
                this._resizeRaf = requestAnimationFrame(() => {
                    this._resizeRaf = null;
                    this._syncCompactMode();
                    if (typeof this._updateScrollMasks === 'function') {
                        this._updateScrollMasks();
                    }
                    this._refreshCanvasControllers();
                });
            });
            this._resizeObserver.observe(this.$wrapper);
        }

        // Add to container
        this._container.appendChild(this.$el);

        // Track dragging state for toggle prevention
        this._wasDragging = false;
        // Track scrolling state to prevent folder clicks after scrolling
        this._wasScrolling = false;
        // Folders that were open before the last shake-collapse (restored on next shake)
        this._shakeOpenFolders = null;

        // Setup folder toggle (only if not dragging)
        this.$title.addEventListener('click', (e) => {
            // Don't toggle if we were dragging
            if (!this._wasDragging) {
                this.toggle();
            }
            // Reset flag after a short delay
            setTimeout(() => {
                this._wasDragging = false;
            }, 100);
        });

        // Disable context menu (right-click menu) on panel
        this.$el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });

        // Setup window resize handler to keep panel within viewport
        this._handleWindowResize = () => {
            this._clampPanelWidthToViewport();
            this._syncCompactMode();
            // Only update positioning if panel is visible
            if (!this._hidden) {
                this.constrainToViewport();
            }
        };
        window.addEventListener('resize', this._handleWindowResize);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', this._handleWindowResize);
            window.visualViewport.addEventListener('scroll', this._handleWindowResize);
        }

        // Setup centralized handler for hiding inputs when clicking/tapping outside
        this._handleOutsideClick = (e) => {
            if (!this.activeInput || this.activeInput.style.display !== 'block') return;

            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            const inputContainer = this.activeInput.closest('.controller');
            const insideInput =
                (inputContainer && (path.includes(inputContainer) || inputContainer.contains(e.target))) ||
                path.includes(this.activeInput);

            if (insideInput) return;

            this.activeInput.style.display = 'none';
            const controller = this.controllers.find(c => c.$input === this.activeInput);
            if (controller) {
                if (controller.$sliderTrack) {
                    controller.$sliderTrack.style.display = '';
                }
                if (controller.$inputButton) {
                    controller.$inputButton.style.display = '';
                }
            }
            this.activeInput.blur();
            this.activeInput = null;
        };
        document.addEventListener('mousedown', this._handleOutsideClick, true);
        document.addEventListener('touchstart', this._handleOutsideClick, true);

        if (this._closed) {
            this.$el.classList.add('_closed');
            this.$children.style.display = 'none';
        } else {
            this.$el.classList.remove('_closed');
        }
    }

    /**
     * Viewport size available to fixed positioning. window.innerWidth/Height include a
     * classic scrollbar, so measuring against them shifted the left margin by its width.
     * @returns {{ width: number, height: number }}
     */
    _viewportSize() {
        const root = document.documentElement;
        return {
            width: root.clientWidth || window.innerWidth,
            height: root.clientHeight || window.innerHeight,
        };
    }

    /**
     * Constrains panel position to viewport boundaries
     * Smoothly moves panel if it's outside viewport boundaries
     * @param {boolean} [immediate=false] - If true, skip ease animation
     */
    constrainToViewport(immediate = false) {
        this._clampPanelWidthToViewport();

        const rect = this.$el.getBoundingClientRect();
        const panelWidth = rect.width;
        const panelHeight = rect.height;
        const { width: viewportWidth, height: viewportHeight } = this._viewportSize();
        const minMargin = this._isCompactViewport() ? 8 : 20; // Minimum distance from viewport edges

        // Get current position (support both left and right positioning)
        const currentLeft = parseFloat(this.$el.style.left);
        const currentRight = parseFloat(this.$el.style.right);
        const currentTop = parseFloat(this.$el.style.top) || rect.top;
        const currentBottom = parseFloat(this.$el.style.bottom);

        // Calculate position from right if right is set, otherwise from left
        let currentRightValue = currentRight || (viewportWidth - (currentLeft || rect.left) - panelWidth);
        let newRight = currentRightValue;
        let newTop = currentTop;
        let needsUpdate = false;

        // Check and adjust right edge (left side of viewport)
        if (newRight + panelWidth > viewportWidth - minMargin) {
            newRight = viewportWidth - panelWidth - minMargin;
            needsUpdate = true;
        }

        // Check and adjust left edge (right side of viewport) - if panel is too far left
        if (newRight < minMargin) {
            newRight = minMargin;
            needsUpdate = true;
        }

        // Check and adjust top edge
        if (newTop < minMargin) {
            newTop = minMargin;
            needsUpdate = true;
        }

        // Check and adjust bottom edge
        if (newTop + panelHeight > viewportHeight - minMargin) {
            newTop = Math.max(minMargin, viewportHeight - panelHeight - minMargin);
            needsUpdate = true;
        }

        // Smoothly move panel to visible position if needed
        if (needsUpdate) {
            if (immediate) {
                // Remove _ease-position class for immediate positioning
                this.$el.classList.remove('_ease-position');
            } else {
                // Add _ease-position class only if panel is visible
                if (this.$el.classList.contains('_visible')) {
                    this.$el.classList.add('_ease-position');
                }
            }
            this.$el.style.right = Math.round(newRight) + 'px';
            this.$el.style.left = 'auto';
            this.$el.style.top = Math.round(newTop) + 'px';

            // Remove _ease-position class after animation completes
            if (!immediate) {
                setTimeout(() => {
                    this.$el.classList.remove('_ease-position');
                }, 150);
            }
        }
    }

    /** @returns {boolean} */
    _isCompactViewport() {
        return this._viewportSize().width <= COMPACT_MAX_WIDTH;
    }

    /**
     * Compact (mobile) density when the viewport is narrow or the panel itself
     * is physically squeezed below COMPACT_PANEL_WIDTH.
     */
    _syncCompactMode() {
        const panelWidth = this.$wrapper?.offsetWidth || this._width;
        const compact =
            this._isCompactViewport() ||
            panelWidth <= COMPACT_PANEL_WIDTH;
        this.$el.classList.toggle('_compact', compact);
    }

    /**
     * @param {number} width
     * @returns {number}
     */
    _clampWidthValue(width) {
        const margin = this._isCompactViewport() ? 8 : 20;
        const minWidth = MIN_WIDTH;
        const maxWidth = Math.min(960, Math.max(minWidth, this._viewportSize().width - margin * 2));
        return Math.max(minWidth, Math.min(Number(width) || minWidth, maxWidth));
    }

    /** Shrink panel width when the viewport is too narrow. */
    _clampPanelWidthToViewport() {
        const current = this.$wrapper?.offsetWidth || this._width;
        const next = this._clampWidthValue(current);
        if (Math.abs(next - current) > 0.5) {
            this._width = next;
            this.$wrapper.style.width = next + 'px';
        }
    }

    /**
     * Keep page/body from scrolling while the user interacts with the fixed panel.
     */
    _setupTouchAndWheelGuards() {
        // Block page rubber-band / scroll on panel chrome (title, etc.).
        // List scrolling is handled by custom drag-to-scroll with touch-action: none.
        this._blockHostTouchMove = (e) => {
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            const onSlider = path.some((n) => n?.classList?.contains?.('slider-track'));
            if (onSlider) return;
            // Let the select menu scroll itself on touch.
            if (path.some((n) => n?.classList?.contains?.('select-menu'))) return;
            // Always prevent page scroll when the finger is on the panel.
            e.preventDefault();
        };
        this.$el.addEventListener('touchmove', this._blockHostTouchMove, { passive: false });

        this._handleChildrenWheel = (e) => {
            // Scroll the panel list, never the page behind it.
            e.stopPropagation();
            const el = this.$children;
            const delta = e.deltaY;
            const atTop = el.scrollTop <= 0 && delta < 0;
            const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && delta > 0;
            if (atTop || atBottom) {
                e.preventDefault();
            }
        };
        this.$children.addEventListener('wheel', this._handleChildrenWheel, { passive: false });
    }

    _injectStyles() {
        // Check if styles already injected in this shadow root
        if (this.shadowRoot.querySelector('style')) return;

        const style = document.createElement('style');
        style.textContent = `
            :host {
                /* Dark theme accent colors (based on #2cc9ff) */
                --accent-color: #2cc9ff;
                --accent-color-70: rgba(44, 201, 255, 0.7);
                --accent-color-50: rgba(44, 201, 255, 0.5);
                --accent-color-30: rgba(44, 201, 255, 0.3);
                --accent-color-20: rgba(44, 201, 255, 0.2);

                /* Controller padding */
                --controller-padding-vertical: 4px;
                --controller-padding-horizontal: 12px;
                --controller-padding: var(--controller-padding-vertical) var(--controller-padding-horizontal);
            }

            :host(._theme-light) {
                /* Light theme accent colors (based on #2cc9ff) */
                --accent-color: #2cc9ff;
                --accent-color-70: rgba(44, 201, 255, 0.7);
                --accent-color-50: rgba(44, 201, 255, 0.5);
                --accent-color-30: rgba(44, 201, 255, 0.3);
                --accent-color-20: rgba(44, 201, 255, 0.2);
                color: #1a1a1a;
            }

            :host {
                position: fixed;
                top: 20px;
                right: 20px;
                width: auto;
                z-index: 10000;
                display: block;
                overflow: visible;
                touch-action: none;
                -webkit-tap-highlight-color: transparent;
                /* Typography starts here: inherited page values (rem-sized line-height, etc.) must not reach the panel */
                font-size: 16px;
                line-height: 1.4;
                letter-spacing: normal;
                box-sizing: border-box;
                color: #ebebeb;
                -webkit-font-smoothing: antialiased;
            }

            /* Ease position - smooth transition for top/right when visible */
            :host(._visible._ease-position) {
                transition: top 0.15s ease-out, right 0.15s ease-out;
            }

            /* Wrapper for content — panel chrome lives here so search overlay can use viewport-fixed positioning */
            .wrapper {
                position: relative;
                display: flex;
                flex-direction: column;
                min-width: ${MIN_WIDTH}px;
                max-width: min(960px, calc(100vw - 40px));
                max-height: min(90vh, calc(100dvh - 40px));
                background-color: rgba(31, 31, 31, 0.75);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                border-radius: 12px;
                corner-shape: squircle;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
                color: #ebebeb;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: 12px;
                user-select: none;
                -webkit-user-select: none;
                overflow: hidden;
                overscroll-behavior: none;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, box-shadow 0.35s ease-out, color 0.35s ease-out, opacity 0.15s ease-out, transform 0.15s ease-out, backdrop-filter 0.25s ease-out;
                opacity: 0;
                pointer-events: none;
                transform: scale(0.99);
            }

            :host(._visible) .wrapper {
                opacity: 1;
                pointer-events: auto;
                transform: scale(1);
            }

            /* Disable pointer events on wrapper content when resizing, dragging, or scrolling */
            :host(._resizing) .wrapper,
            :host(._dragging) .wrapper,
            :host(._scrolling) .wrapper {
                pointer-events: none !important;
            }

            :host(._resizing) .wrapper *,
            :host(._dragging) .wrapper *,
            :host(._scrolling) .wrapper * {
                pointer-events: none !important;
            }

            :host(._resizing) .wrapper {
                opacity: 0.5;
            }

            :host(._dragging) .wrapper {
                opacity: 0.92;
            }

            /* Stronger blur while dragging */
            :host(._dragging) .wrapper {
                backdrop-filter: blur(20px);
                -webkit-backdrop-filter: blur(20px);
            }

            /* Re-enable pointer events on resize handles during resizing */
            :host(._resizing) .resize-handle {
                pointer-events: auto !important;
            }

            /* Set cursor for entire panel when resizing, dragging, or scrolling */
            :host(._resizing) {
                cursor: ew-resize !important;
            }

            :host(._dragging) {
                cursor: grabbing !important;
            }

            :host(._scrolling) {
                cursor: grabbing !important;
            }

            /* Remove browser focus rings everywhere in the panel (Tab, click / press):
               the panel draws its own hover/active states */
            :focus,
            :focus-visible {
                outline: none !important;
            }

            /* Black text selection */
            :host ::selection {
                background-color: #000000;
                color: #ebebeb;
            }

            :host ::-moz-selection {
                background-color: #000000;
                color: #ebebeb;
            }

            .title {
                padding: 10px 6px;
                background-color: rgba(17, 17, 17, 1);
                cursor: grab;
                font-weight: 600;
                line-height: 1.4;
                position: relative;
                -webkit-tap-highlight-color: transparent;
                display: flex;
                align-items: center;
                justify-content: center;
                text-align: center;
                transition: background-color 0.35s ease-out;
                gap: 8px;
                z-index: 2;
            }

            .title-text {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                flex: 1;
                min-width: 0;
                text-align: center;
                padding-left: 28px;
                /* Right side always reserves room for the panel reset button */
                padding-right: 28px;
            }

            .title._has-theme .title-text,
            .title._has-search .title-text,
            .title._has-save .title-text {
                padding-right: 52px;
            }

            .title._has-search._has-theme .title-text,
            .title._has-save._has-search .title-text,
            .title._has-save._has-theme .title-text {
                padding-right: 76px;
            }

            .title._has-save._has-search._has-theme .title-text {
                padding-right: 100px;
            }

            .title-icon {
                appearance: none;
                -webkit-appearance: none;
                position: absolute;
                top: 50%;
                transform: translateY(-50%);
                width: 22px;
                height: 22px;
                margin: 0;
                padding: 0;
                border: none;
                background: transparent;
                display: flex;
                align-items: center;
                justify-content: center;
                color: rgba(255, 255, 255, 0.45);
                cursor: pointer;
                border-radius: 4px;
                transition: color 0.2s ease;
                -webkit-tap-highlight-color: transparent;
            }

            .title-icon svg {
                display: block;
                pointer-events: none;
            }

            .title-icon:hover {
                color: rgba(255, 255, 255, 0.85);
            }

            .title-icon:active {
                color: #fff;
            }

            .theme-toggle {
                right: 8px;
            }

            .search-toggle {
                right: 8px;
            }

            .title._has-theme .search-toggle {
                right: 32px;
            }

            /* Copy sits left of the reset / search / theme icon group */
            .local-save {
                right: 32px;
            }

            .title._has-search .local-save,
            .title._has-theme .local-save {
                right: 56px;
            }

            .title._has-search._has-theme .local-save {
                right: 80px;
            }

            /* Reset sits right after the search button */
            .panel-reset {
                right: 8px;
            }

            .title._has-search .panel-reset,
            .title._has-theme .panel-reset {
                right: 32px;
            }

            .title._has-search._has-theme .panel-reset {
                right: 56px;
            }

            .panel-reset svg {
                width: 14px;
                height: 14px;
            }

            /* Brief accent flash after the panel data was copied */
            .local-save._copied,
            :host(._theme-light) .local-save._copied {
                color: var(--accent-color);
            }

            /* Reset feedback: accent flash + spinning circular arrow */
            @keyframes dhgui-reset-spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }

            ._resetting svg {
                animation: dhgui-reset-spin 0.55s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .panel-reset._resetting,
            :host(._theme-light) .panel-reset._resetting,
            .pad-reset._resetting,
            :host(._theme-light) .pad-reset._resetting,
            .folder-reset._resetting {
                color: var(--accent-color);
            }

            .folder-reset._resetting {
                opacity: 1;
            }

            .title:active {
                opacity: 0.8;
            }

            .triangle {
                appearance: none;
                -webkit-appearance: none;
                position: absolute;
                top: 50%;
                left: 8px;
                width: 22px;
                height: 22px;
                margin: 0;
                padding: 0;
                border: none;
                background: transparent;
                color: inherit;
                cursor: pointer;
                transition: transform 0.15s ease-out;
                /* will-change: transform; */
                transform: translateY(-50%);
            }

            .triangle:before {
                content: "";
                position: absolute;
                top: 50%;
                left: 50%;
                width: 0;
                height: 0;
                border-left: 3px solid transparent;
                border-right: 3px solid transparent;
                border-top: 6px solid currentColor;
                transform: translate(-50%, -50%) translateY(1px);
            }

            :host(._closed) .triangle {
                transform: translateY(-50%) rotate(-90deg);
            }

            .wrapper .children {
                position: relative;
                overflow-y: auto;
                overflow-x: hidden;
                flex: 1;
                -ms-overflow-style: none;  /* IE and Edge */
                scrollbar-width: none;  /* Firefox */
                -webkit-overflow-scrolling: touch;
                overscroll-behavior: contain;
                /* will-change: transform; */
                padding-bottom: 10px;
                /* Custom drag-to-scroll owns the gesture (native pan fails under :host touch-action:none). */
                touch-action: none;
            }

            .controller {
                display: flex;
                align-items: center;
                padding: var(--controller-padding);
                background-color: transparent;
                transition: background-color 0.35s ease;
                /* will-change: background-color; */
            }

            .controller._highlight,
            .folder-title._highlight {
                animation: dhgui-controller-highlight 0.5s ease-in-out 3;
                border-radius: 4px;
                z-index: 1;
                position: relative;
            }

            @keyframes dhgui-controller-highlight {
                0%, 100% {
                    background-color: transparent;
                }
                50% {
                    background-color: var(--accent-color-20);
                }
            }

            .controller:hover {
                background-color: rgba(79, 79, 79, 0.3);
                transition: background-color 0.05s ease;
            }

            .controller._locked {
                opacity: 0.42;
                pointer-events: none;
                cursor: default;
            }

            .controller._locked:hover {
                background-color: transparent;
            }

            .controller._button {
                padding: 0;
            }

            .controller-name {
                flex: 0 0 45%;
                min-width: 100px;
                padding-right: 8px;
                font-size: 12px;
                line-height: 1.4;
                display: flex;
                align-items: center;
                white-space: nowrap;
                overflow: hidden;
            }

            .controller-name-text {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .controller-mark {
                flex: 0 0 auto;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 12px;
                height: 12px;
                margin-right: 5px;
                line-height: 0;
            }

            .controller-mark[hidden] {
                display: none;
            }

            .controller-mark svg {
                width: 12px;
                height: 12px;
                display: block;
            }

            .controller._mark-new .controller-mark {
                color: #38bdf8;
            }

            .controller._mark-experimental .controller-mark {
                color: #facc15;
            }

            .controller._mark-essential .controller-mark {
                color: #4ade80;
            }

            .controller._mark-dangerous .controller-mark {
                color: #f87171;
            }

            .controller-widget {
                flex: 1;
                display: flex;
                align-items: center;
            }

            .controller input[type="number"],
            .controller input[type="text"] {
                width: 100%;
                padding: 4px 6px;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 11px;
                line-height: 1.4;
                font-family: inherit;
                outline: none;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            .controller input[type="number"]:focus,
            .controller input[type="text"]:focus {
                background-color: rgba(89, 89, 89, 0.8);
                border-color: rgba(255, 255, 255, 0.2);
            }

            .controller._color .color-display {
                width: 30px;
                height: 20px;
                border-radius: 6px;
                corner-shape: squircle;
                position: relative;
                cursor: pointer;
                border: 1px solid rgba(255, 255, 255, 0.2);
            }

            .controller._color input[type="color"] {
                position: absolute;
                width: 100%;
                height: 100%;
                opacity: 0;
                cursor: pointer;
            }

            .controller._color input[type="text"] {
                margin-left: 8px;
                flex: 1;
            }

            .controller._button {
                padding: 0;
            }

            .controller._button .controller-name {
                display: none;
            }

            .controller._button .controller-widget {
                width: 100%;
                flex: 1 1 100%;
                margin: 0;
                padding: 3px 0;
            }

            .controller._button button {
                position: relative;
                width: calc(100% - 24px);
                margin: 0 12px;
                padding: 6px 12px;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 11px;
                line-height: 1.4;
                font-family: inherit;
                cursor: pointer;
                outline: none;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
                box-sizing: border-box;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .controller._button button .button-text {
                position: relative;
                z-index: 1;
            }

            .controller._button button .button-glow {
                position: absolute;
                pointer-events: none;
                width: 300px;
                height: 300px;
                margin-left: -150px;
                margin-top: -150px;
                left: 0;
                top: 0;
                border-radius: 50%;
                background: radial-gradient(circle, var(--accent-color-30) 0%, var(--accent-color-20) 40%, transparent 70%);
                opacity: 0;
                transition: opacity 0.2s ease-out;
            }

            .controller._button button:hover {
                background-color: rgba(79, 79, 79, 0.8);
            }

            .controller._button button:active {
                background-color: rgba(89, 89, 89, 0.8);
            }

            .controller._text {
                padding: 6px 12px;
            }

            .controller._text .controller-widget {
                margin: 0;
                padding: 0;
            }

            .controller._text .text-display {
                color: #ebebeb;
                font-size: 11px;
                line-height: 1.4;
                word-break: break-word;
                transition: color 0.35s ease-out;
            }

            .controller._image {
                padding: 6px 12px;
            }

            .controller._image .controller-widget {
                margin: 0;
                padding: 0;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 0;
            }

            .controller._image .image-display {
                max-width: 100%;
                max-height: 120px;
                height: auto;
                display: block;
                border-radius: 6px;
                object-fit: contain;
            }

            .controller._canvas {
                padding: 6px 12px;
            }

            .controller._canvas .controller-widget {
                margin: 0;
                padding: 0;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 0;
            }

            .controller._canvas .canvas-display-host {
                display: flex;
                justify-content: center;
                align-items: center;
                width: 100%;
            }

            .controller._canvas .canvas-display {
                max-width: 100%;
                max-height: 120px;
                width: auto;
                height: auto;
                display: block;
                border-radius: 6px;
                image-rendering: pixelated;
            }

            .controller._pose2d,
            .controller._pose3d,
            .controller._angle,
            .controller._joystick,
            .controller._bezier,
            .controller._gradient {
                align-items: flex-start;
            }

            .controller._pose2d .controller-widget,
            .controller._pose3d .controller-widget,
            .controller._angle .controller-widget,
            .controller._joystick .controller-widget,
            .controller._bezier .controller-widget,
            .controller._gradient .controller-widget {
                display: block;
                width: 100%;
                min-width: 0;
                min-height: 0;
            }

            .pose2d-pad,
            .pose3d-view,
            .angle-dial,
            .joystick-pad,
            .bezier-pad {
                width: 100%;
                max-width: 200px;
                aspect-ratio: 1 / 1;
                height: auto;
                display: block;
                box-sizing: border-box;
                border: 1px solid rgba(255, 255, 255, 0.12);
                border-radius: 6px;
                corner-shape: squircle;
                background-color: rgba(255, 255, 255, 0.04);
                overflow: hidden;
                cursor: crosshair;
                touch-action: none;
                -webkit-tap-highlight-color: transparent;
            }

            .pose3d-view,
            .angle-dial,
            .joystick-pad,
            .bezier-pad {
                cursor: grab;
            }

            .pose3d-view:active,
            .angle-dial:active,
            .joystick-pad:active,
            .bezier-pad:active {
                cursor: grabbing;
            }

            /* Canvas pads: wrapper + small reset button in the top-right corner */
            .pad-wrap {
                position: relative;
                width: 100%;
                max-width: 200px;
            }

            .pad-wrap > canvas {
                width: 100%;
                display: block;
            }

            .pad-reset {
                position: absolute;
                top: 3px;
                right: 3px;
                width: 16px;
                height: 16px;
                margin: 0;
                padding: 0;
                border: none;
                border-radius: 4px;
                background-color: rgba(0, 0, 0, 0.3);
                color: rgba(255, 255, 255, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
                transition: color 0.2s ease, background-color 0.2s ease;
            }

            .pad-reset svg {
                width: 10px;
                height: 10px;
                display: block;
                pointer-events: none;
            }

            .pad-reset:hover {
                color: rgba(255, 255, 255, 0.95);
                background-color: rgba(0, 0, 0, 0.5);
            }

            .pad-reset:active {
                color: #fff;
            }

            .gradient-bar {
                width: 100%;
                max-width: none;
                height: 76px;
                display: block;
                box-sizing: border-box;
                border: 1px solid rgba(255, 255, 255, 0.12);
                border-radius: 6px;
                corner-shape: squircle;
                background-color: rgba(255, 255, 255, 0.04);
                overflow: hidden;
                cursor: pointer;
                touch-action: none;
                -webkit-tap-highlight-color: transparent;
            }

            .gradient-color-input {
                position: absolute;
                width: 1px;
                height: 1px;
                opacity: 0;
                pointer-events: none;
            }

            .controller._range .controller-widget {
                position: relative;
                height: 20px;
                display: flex;
                align-items: center;
            }

            .controller._range .range-track {
                flex: 1;
                height: 20px;
                overflow: visible;
                cursor: grab;
            }

            .controller._range .range-track._dragging {
                cursor: grabbing;
            }

            .controller._range .range-fill {
                left: 0;
                width: 0;
            }

            .range-thumb {
                position: absolute;
                top: 50%;
                width: 12px;
                height: 12px;
                margin-left: -6px;
                margin-top: -6px;
                border-radius: 50%;
                background: var(--accent-color);
                border: 1.5px solid rgba(255, 255, 255, 0.7);
                box-sizing: border-box;
                pointer-events: none;
                z-index: 2;
                cursor: grab;
            }

            :host(._theme-light) .pose2d-pad,
            :host(._theme-light) .pose3d-view,
            :host(._theme-light) .angle-dial,
            :host(._theme-light) .joystick-pad,
            :host(._theme-light) .bezier-pad,
            :host(._theme-light) .gradient-bar {
                border-color: rgba(0, 0, 0, 0.12);
                background-color: rgba(0, 0, 0, 0.04);
            }

            :host(._theme-light) .pad-reset {
                background-color: rgba(255, 255, 255, 0.6);
                color: rgba(0, 0, 0, 0.45);
            }

            :host(._theme-light) .pad-reset:hover {
                color: rgba(0, 0, 0, 0.85);
                background-color: rgba(255, 255, 255, 0.85);
            }

            .controller._select .controller-widget {
                position: relative;
                min-width: 0;
            }

            /* Trigger (visible part of the custom select) */
            .select {
                position: relative;
                display: flex;
                align-items: center;
                gap: 6px;
                width: 100%;
                min-width: 0;
                height: 20px;
                padding: 0 6px;
                line-height: 1.4;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 11px;
                font-family: inherit;
                cursor: pointer;
                box-sizing: border-box;
                outline: none;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            .select:hover {
                background-color: rgba(79, 79, 79, 0.8);
            }

            .select._open {
                background-color: rgba(89, 89, 89, 0.8);
                border-color: rgba(255, 255, 255, 0.2);
            }

            .select-value {
                flex: 1 1 auto;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .select-arrow {
                flex: 0 0 auto;
                display: flex;
                align-items: center;
                color: rgba(255, 255, 255, 0.45);
                transition: transform 0.15s ease-out, color 0.2s ease;
                pointer-events: none;
            }

            .select-arrow svg {
                display: block;
            }

            .select._open .select-arrow {
                transform: rotate(180deg);
            }

            /* Transparent native select on top: mobile keeps the OS picker */
            .select-native {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                opacity: 0;
                border: 0;
                padding: 0;
                margin: 0;
                background: transparent;
                color: transparent;
                font-size: 11px;
                font-family: inherit;
                cursor: pointer;
                appearance: none;
                -webkit-appearance: none;
                outline: none;
                pointer-events: auto;
            }

            /* Dropdown list — appended to the panel host, so it escapes .wrapper overflow */
            .select-menu {
                position: fixed;
                z-index: 10001;
                min-width: 80px;
                max-height: 260px;
                overflow-y: auto;
                overscroll-behavior: contain;
                -webkit-overflow-scrolling: touch;
                scrollbar-width: none;
                -ms-overflow-style: none;
                padding: 4px;
                background-color: rgba(31, 31, 31, 0.92);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 10px;
                corner-shape: squircle;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
                color: #ebebeb;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                font-size: 11px;
                line-height: 1.4;
                text-align: left;
                box-sizing: border-box;
                touch-action: auto;
                transform-origin: top center;
                animation: dhgui-select-in 0.14s ease-out;
                transition: opacity 0.13s ease-in;
            }

            .select-menu._closing {
                opacity: 0;
                animation: none;
            }

            @media (prefers-reduced-motion: reduce) {
                .select-menu {
                    animation: none;
                    transition: none;
                }
            }

            .select-menu::-webkit-scrollbar {
                display: none;
                width: 0;
                height: 0;
            }

            @keyframes dhgui-select-in {
                from {
                    opacity: 0;
                    transform: translateY(-4px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            .select-option {
                display: flex;
                align-items: center;
                gap: 6px;
                padding: 4px 6px;
                line-height: 1.4;
                border-radius: 6px;
                corner-shape: squircle;
                cursor: pointer;
                white-space: nowrap;
                color: #ebebeb;
                transition: background-color 0.12s ease, color 0.12s ease;
            }

            .select-option._active {
                background-color: rgba(255, 255, 255, 0.08);
            }

            .select-option._selected {
                color: var(--accent-color);
                font-weight: 600;
            }

            .select-option-label {
                flex: 1 1 auto;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .select-option-check {
                flex: 0 0 auto;
                display: flex;
                align-items: center;
                color: var(--accent-color);
                opacity: 0;
                transition: opacity 0.12s ease;
            }

            .select-option-check svg {
                display: block;
            }

            .select-option._selected .select-option-check {
                opacity: 1;
            }

            .controller._locked .select {
                cursor: default;
            }

            /* Custom checkbox: themed box, native input kept invisible on top */
            .checkbox {
                position: relative;
                width: 18px;
                height: 18px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                box-sizing: border-box;
                border: 1px solid rgba(255, 255, 255, 0.22);
                border-radius: 5px;
                corner-shape: squircle;
                background-color: rgba(255, 255, 255, 0.06);
                color: #0b1a22;
                cursor: pointer;
                transition:
                    background-color 0.15s ease,
                    border-color 0.15s ease,
                    color 0.15s ease;
            }

            .checkbox svg {
                width: 12px;
                height: 12px;
                display: block;
                pointer-events: none;
                opacity: 0;
                transform: scale(0.6);
                transition: opacity 0.12s ease, transform 0.14s ease;
            }

            .checkbox._checked {
                background-color: var(--accent-color);
                border-color: var(--accent-color);
            }

            .checkbox._checked svg {
                opacity: 1;
                transform: scale(1);
            }

            .checkbox input[type="checkbox"] {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                margin: 0;
                padding: 0;
                opacity: 0;
                cursor: pointer;
                -webkit-appearance: none;
                appearance: none;
            }

            .controller._checkbox .controller-widget {
                justify-content: flex-start;
                padding: 8px 0;
                margin: -8px 0;
                cursor: pointer;
            }

            .controller._checkbox:hover .checkbox {
                border-color: rgba(255, 255, 255, 0.35);
                background-color: rgba(255, 255, 255, 0.1);
            }

            .controller._checkbox:hover .checkbox._checked {
                border-color: var(--accent-color);
                background-color: var(--accent-color);
            }

            .controller._checkbox._locked .checkbox {
                cursor: default;
            }

            :host(._theme-light) .checkbox {
                border-color: rgba(0, 0, 0, 0.25);
                background-color: rgba(0, 0, 0, 0.05);
            }

            :host(._theme-light) .checkbox._checked {
                background-color: var(--accent-color);
                border-color: var(--accent-color);
            }

            :host(._theme-light) .controller._checkbox:hover .checkbox {
                border-color: rgba(0, 0, 0, 0.4);
                background-color: rgba(0, 0, 0, 0.09);
            }

            :host(._theme-light) .controller._checkbox:hover .checkbox._checked {
                border-color: var(--accent-color);
                background-color: var(--accent-color);
            }

            /* Slider styles */
            .controller._int .controller-widget,
            .controller._float .controller-widget {
                position: relative;
                height: 20px;
                display: flex;
                align-items: center;
            }

            .controller._int .slider-track,
            .controller._float .slider-track {
                flex: 1;
                height: 20px;
                background-color: rgba(66, 66, 66, 0.8);
                border-radius: 6px;
                corner-shape: squircle;
                position: relative;
                cursor: pointer;
                overflow: hidden;
                touch-action: none;
                transition: background-color 0.35s ease-out;
            }

            .slider-fill {
                height: 100%;
                background-color: var(--accent-color);
                border-radius: 6px;
                corner-shape: squircle;
                position: absolute;
                left: 0;
                top: 0;
                /* will-change: width; */
            }

            .slider-fill::before {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 50%;
                background: linear-gradient(to bottom, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0.15));
            }

            .slider-value {
                position: absolute;
                left: 6px;
                top: 50%;
                transform: translateY(-50%);
                color: #ebebeb;
                font-size: 11px;
                line-height: 1.4;
                pointer-events: none;
                z-index: 1;
                transition: color 0.35s ease-out;
            }

            .slider-input {
                flex: 1;
                height: 20px;
                padding: 0 6px;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 11px;
                font-family: inherit;
                outline: none;
                box-sizing: border-box;
                -moz-appearance: textfield;
                position: relative;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            .slider-input::-webkit-outer-spin-button,
            .slider-input::-webkit-inner-spin-button {
                -webkit-appearance: none;
                margin: 0;
            }

            .slider-input-button {
                width: 20px;
                height: 20px;
                padding: 0;
                margin-left: 6px;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 12px;
                font-family: inherit;
                cursor: pointer;
                outline: none;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
                transform: scaleX(-1);
            }

            .slider-input-button:hover {
                background-color: rgba(79, 79, 79, 0.8);
            }

            .slider-input-button:active {
                background-color: rgba(89, 89, 89, 0.8);
            }

            :host(._theme-light) .slider-input-button {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
            }

            :host(._theme-light) .slider-input-button:hover {
                background-color: rgba(240, 240, 240, 0.9);
            }

            :host(._theme-light) .slider-input-button:active {
                background-color: rgba(230, 230, 230, 0.9);
            }

            .folder {
                border-left: 2px solid rgba(255, 255, 255, 0.1);
                transition: border-left-color 0.35s ease-out;
            }

            /* Folder border colors based on nesting level */
            ._level-0 {
                border-left-color: var(--accent-color);
            }

            ._level-1 {
                border-left-color: var(--accent-color-70);
            }

            ._level-2 {
                border-left-color: var(--accent-color-50);
            }

            ._level-3 {
                border-left-color: var(--accent-color-30);
            }

            ._level-4,
            ._level-5,
            ._level-6 {
                border-left-color: var(--accent-color-20);
            }

            .folder-title {
                padding: 6px 12px;
                padding-left: 28px;
                cursor: pointer;
                font-weight: 500;
                line-height: 1.4;
                position: relative;
                -webkit-tap-highlight-color: transparent;
                display: flex;
                align-items: center;
            }

            .folder-title-text {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                flex: 1;
                min-width: 0;
            }

            .folder-copy {
                flex-shrink: 0;
                margin-left: 8px;
                width: 18px;
                height: 18px;
                padding: 0;
                border: none;
                border-radius: 3px;
                background: transparent;
                color: currentColor;
                opacity: 0;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: opacity 0.12s ease, background-color 0.12s ease, color 0.12s ease;
                -webkit-tap-highlight-color: transparent;
            }

            .folder-copy svg {
                width: 14px;
                height: 14px;
                display: block;
                pointer-events: none;
                flex-shrink: 0;
            }

            .folder-reset svg {
                width: 12px;
                height: 12px;
            }

            .folder-title:hover .folder-copy,
            .folder-copy:focus-visible {
                opacity: 0.55;
            }

            .folder-copy:hover,
            .folder-copy:focus-visible {
                opacity: 1;
                background-color: rgba(255, 255, 255, 0.1);
            }

            .folder-copy:active {
                opacity: 0.85;
            }

            .folder-copy._copied {
                opacity: 1;
                color: var(--accent-color, #6ee7b7);
            }

            .folder-title .triangle {
                appearance: none;
                -webkit-appearance: none;
                position: absolute;
                top: 50%;
                left: 12px;
                width: 10px;
                height: 10px;
                margin: 0;
                padding: 0;
                border: none;
                background: transparent;
                color: inherit;
                cursor: pointer;
                transition: transform 0.15s ease-out;
                /* will-change: transform; */
                transform: translateY(-50%);
            }

            .folder-title .triangle:before {
                content: "";
                position: absolute;
                top: 50%;
                left: 50%;
                width: 0;
                height: 0;
                border-left: 3px solid transparent;
                border-right: 3px solid transparent;
                border-top: 6px solid currentColor;
                transform: translate(-50%, -50%) translateY(1px);
            }

            .folder._closed > .folder-title .triangle {
                transform: translateY(-50%) rotate(-90deg);
            }

            .folder-title:hover {
                background-color: rgba(255, 255, 255, 0.05);
            }

            .folder-children {
                overflow: hidden;
                margin-left: 16px;
                /* will-change: transform; */
            }

            .resize-handle {
                position: absolute;
                left: 0;
                top: 0;
                bottom: 0;
                width: 4px;
                cursor: ew-resize;
                background-color: transparent;
                z-index: 10;
            }

            ._resizing {
                user-select: none;
            }

            ._dragging {
                user-select: none;
            }

            ._dragging .title,
            .title:active {
                cursor: grabbing;
            }

            ._scrolling {
                user-select: none;
            }

            /* Hide scrollbar */
            .children::-webkit-scrollbar {
                display: none;
                width: 0;
            }

            /* Scroll gradient masks */
            .dh-gui {
                position: relative;
            }

            .scroll-mask {
                position: absolute;
                left: 0;
                right: 0;
                height: 40px;
                pointer-events: none;
                z-index: 1;
                transition: opacity 0.2s ease;
                opacity: 0;
            }

            .scroll-mask._top {
                top: 38px;
                /* Curved falloff (quadratic ease-out): the opaque band stays compressed near
                   the edge and transparency stretches out, so it reads as a shadow rolling
                   off a cylindrical surface instead of a linear ramp */
                background: linear-gradient(
                    to bottom,
                    rgba(0, 0, 0, 0.35) 0%,
                    rgba(0, 0, 0, 0.2835) 10%,
                    rgba(0, 0, 0, 0.224) 20%,
                    rgba(0, 0, 0, 0.1618) 32%,
                    rgba(0, 0, 0, 0.1059) 45%,
                    rgba(0, 0, 0, 0.056) 60%,
                    rgba(0, 0, 0, 0.0219) 75%,
                    rgba(0, 0, 0, 0.005) 88%,
                    transparent 100%
                );
            }

            .scroll-mask._bottom {
                bottom: 0;
                background: linear-gradient(
                    to top,
                    rgba(0, 0, 0, 0.35) 0%,
                    rgba(0, 0, 0, 0.2835) 10%,
                    rgba(0, 0, 0, 0.224) 20%,
                    rgba(0, 0, 0, 0.1618) 32%,
                    rgba(0, 0, 0, 0.1059) 45%,
                    rgba(0, 0, 0, 0.056) 60%,
                    rgba(0, 0, 0, 0.0219) 75%,
                    rgba(0, 0, 0, 0.005) 88%,
                    transparent 100%
                );
            }

            /* Light theme — panel chrome on .wrapper */
            :host(._theme-light) .wrapper {
                background-color: rgba(245, 245, 245, 0.75);
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
                color: #1a1a1a;
            }

            :host(._theme-light) ::selection {
                background-color: #e0e0e0;
                color: #1a1a1a;
            }

            :host(._theme-light) ::-moz-selection {
                background-color: #e0e0e0;
                color: #1a1a1a;
            }

            :host(._theme-light) .title {
                background-color: rgba(235, 235, 235, 1);
            }

            :host(._theme-light) .controller {
                background-color: transparent;
            }

            :host(._theme-light) .controller:hover {
                background-color: rgba(0, 0, 0, 0.05);
            }

            :host(._theme-light) .controller._locked:hover {
                background-color: transparent;
            }

            :host(._theme-light) .controller._mark-new .controller-mark {
                color: #0284c7;
            }

            :host(._theme-light) .controller._mark-experimental .controller-mark {
                color: #ca8a04;
            }

            :host(._theme-light) .controller._mark-essential .controller-mark {
                color: #16a34a;
            }

            :host(._theme-light) .controller._mark-dangerous .controller-mark {
                color: #dc2626;
            }

            :host(._theme-light) .controller input[type="number"],
            :host(._theme-light) .controller input[type="text"] {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
            }

            :host(._theme-light) .controller input[type="number"]:focus,
            :host(._theme-light) .controller input[type="text"]:focus {
                background-color: rgba(255, 255, 255, 1);
                border-color: rgba(0, 0, 0, 0.3);
            }

            :host(._theme-light) .controller._button button {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            :host(._theme-light) .controller._button button:hover {
                background-color: rgba(240, 240, 240, 0.9);
            }

            :host(._theme-light) .controller._button button:active {
                background-color: rgba(230, 230, 230, 0.9);
            }

            :host(._theme-light) .controller._text .text-display {
                color: #1a1a1a;
                transition: color 0.35s ease-out;
            }

            :host(._theme-light) .select {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            :host(._theme-light) .select:hover {
                background-color: rgba(240, 240, 240, 0.9);
            }

            :host(._theme-light) .select._open {
                background-color: rgba(230, 230, 230, 0.9);
            }

            :host(._theme-light) .select-arrow {
                color: rgba(0, 0, 0, 0.4);
            }

            :host(._theme-light) .select-menu {
                background-color: rgba(245, 245, 245, 0.94);
                border: 1px solid rgba(0, 0, 0, 0.1);
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
                color: #1a1a1a;
            }

            :host(._theme-light) .select-option {
                color: #1a1a1a;
            }

            :host(._theme-light) .select-option._active {
                background-color: rgba(0, 0, 0, 0.06);
            }

            :host(._theme-light) .controller._color .color-display {
                border: 1px solid rgba(0, 0, 0, 0.3);
            }

            :host(._theme-light) .controller._int .slider-track,
            :host(._theme-light) .controller._float .slider-track {
                background-color: rgba(255, 255, 255, 0.9);
                transition: background-color 0.35s ease-out;
            }

            :host(._theme-light) .slider-input {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            :host(._theme-light) .slider-value {
                color: #1a1a1a;
                transition: color 0.35s ease-out;
            }

            :host(._theme-light) .folder-title:hover {
                background-color: rgba(0, 0, 0, 0.05);
            }

            :host(._theme-light) .folder-copy:hover,
            :host(._theme-light) .folder-copy:focus-visible {
                background-color: rgba(0, 0, 0, 0.08);
            }

            :host(._theme-light) .folder {
                border-left-color: rgba(0, 0, 0, 0.3);
                transition: border-left-color 0.35s ease-out;
            }

            /* Folder border colors based on nesting level for light theme */
            :host(._theme-light) ._level-0 {
                border-left-color: var(--accent-color);
            }

            :host(._theme-light) ._level-1 {
                border-left-color: var(--accent-color-70);
            }

            :host(._theme-light) ._level-2 {
                border-left-color: var(--accent-color-50);
            }

            :host(._theme-light) ._level-3 {
                border-left-color: var(--accent-color-30);
            }

            :host(._theme-light) ._level-4,
            :host(._theme-light) ._level-5,
            :host(._theme-light) ._level-6 {
                border-left-color: var(--accent-color-20);
            }

            :host(._theme-light) .title-icon {
                color: rgba(0, 0, 0, 0.4);
            }

            :host(._theme-light) .title-icon:hover {
                color: rgba(0, 0, 0, 0.75);
            }

            :host(._theme-light) .title-icon:active {
                color: rgba(0, 0, 0, 0.9);
            }

            /* Viewport-only: phone margins / max box (not panel-width compact) */
            @media (max-width: 640px) {
                :host {
                    top: 8px;
                    right: 8px;
                }

                .wrapper {
                    max-width: calc(100vw - 16px);
                    max-height: calc(100dvh - 16px);
                }
            }

            /* Compact density: narrow viewport OR physically narrow panel */
            :host(._compact) .wrapper {
                --controller-padding-vertical: 2px;
                --controller-padding-horizontal: 8px;
                --controller-padding: var(--controller-padding-vertical) var(--controller-padding-horizontal);
                min-width: ${MIN_WIDTH}px;
                font-size: 10px;
                border-radius: 8px;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
            }

            :host(._compact) .title {
                padding: 6px 4px;
                gap: 4px;
            }

            :host(._compact) .title-text {
                padding-left: 24px;
                padding-right: 24px;
            }

            :host(._compact) .title._has-theme .title-text,
            :host(._compact) .title._has-search .title-text,
            :host(._compact) .title._has-save .title-text {
                padding-right: 46px;
            }

            :host(._compact) .title._has-search._has-theme .title-text,
            :host(._compact) .title._has-save._has-search .title-text,
            :host(._compact) .title._has-save._has-theme .title-text {
                padding-right: 68px;
            }

            :host(._compact) .title._has-save._has-search._has-theme .title-text {
                padding-right: 90px;
            }

            :host(._compact) .triangle {
                left: 6px;
                width: 20px;
                height: 20px;
            }

            :host(._compact) .triangle:before {
                border-left-width: 2.5px;
                border-right-width: 2.5px;
                border-top-width: 5px;
            }

            :host(._compact) .title-icon {
                width: 20px;
                height: 20px;
            }

            :host(._compact) .title-icon svg {
                width: 12px;
                height: 12px;
            }

            :host(._compact) .theme-toggle {
                right: 6px;
            }

            :host(._compact) .search-toggle {
                right: 6px;
            }

            :host(._compact) .title._has-theme .search-toggle {
                right: 28px;
            }

            :host(._compact) .local-save {
                right: 28px;
            }

            :host(._compact) .title._has-search .local-save,
            :host(._compact) .title._has-theme .local-save {
                right: 50px;
            }

            :host(._compact) .title._has-search._has-theme .local-save {
                right: 72px;
            }

            :host(._compact) .panel-reset {
                right: 6px;
            }

            :host(._compact) .title._has-search .panel-reset,
            :host(._compact) .title._has-theme .panel-reset {
                right: 28px;
            }

            :host(._compact) .title._has-search._has-theme .panel-reset {
                right: 50px;
            }

            :host(._compact) .scroll-mask {
                height: 28px;
            }

            :host(._compact) .scroll-mask._top {
                top: 28px;
            }

            :host(._compact) .wrapper .children {
                padding-bottom: 6px;
            }

            :host(._compact) .controller-name {
                flex: 0 0 42%;
                min-width: 64px;
                padding-right: 6px;
                font-size: 10px;
            }

            :host(._compact) .controller input[type="number"],
            :host(._compact) .controller input[type="text"] {
                padding: 3px 5px;
                font-size: 10px;
                border-radius: 4px;
            }

            :host(._compact) .controller._color .color-display {
                width: 24px;
                height: 16px;
                border-radius: 4px;
            }

            :host(._compact) .controller._button .controller-widget {
                padding: 2px 0;
            }

            :host(._compact) .controller._button button {
                padding: 5px 8px;
                font-size: 10px;
                border-radius: 4px;
            }

            :host(._compact) .select {
                height: 16px;
                padding: 0 5px;
                font-size: 10px;
                border-radius: 4px;
            }

            :host(._compact) .select-arrow svg {
                width: 9px;
                height: 9px;
            }

            :host(._compact) .select-menu {
                font-size: 10px;
                padding: 3px;
                border-radius: 8px;
            }

            :host(._compact) .select-option {
                padding: 3px 5px;
                border-radius: 4px;
            }

            :host(._compact) .checkbox {
                width: 16px;
                height: 16px;
                border-radius: 4px;
            }

            :host(._compact) .checkbox svg {
                width: 10px;
                height: 10px;
            }

            :host(._compact) .controller._checkbox .controller-widget {
                padding: 6px 0;
                margin: -6px 0;
            }

            :host(._compact) .controller._int .controller-widget,
            :host(._compact) .controller._float .controller-widget {
                height: 16px;
            }

            :host(._compact) .controller._pose2d .controller-widget,
            :host(._compact) .controller._pose3d .controller-widget,
            :host(._compact) .controller._angle .controller-widget,
            :host(._compact) .controller._joystick .controller-widget,
            :host(._compact) .controller._bezier .controller-widget,
            :host(._compact) .controller._gradient .controller-widget {
                min-height: 0;
            }

            :host(._compact) .pad-reset {
                top: 2px;
                right: 2px;
                width: 14px;
                height: 14px;
                border-radius: 3px;
            }

            :host(._compact) .pad-reset svg {
                width: 9px;
                height: 9px;
            }

            :host(._compact) .controller._range .controller-widget {
                height: 16px;
            }

            :host(._compact) .controller._int .slider-track,
            :host(._compact) .controller._float .slider-track,
            :host(._compact) .controller._range .slider-track {
                height: 16px;
                border-radius: 4px;
            }

            :host(._compact) .slider-fill {
                border-radius: 4px;
            }

            :host(._compact) .slider-value {
                left: 4px;
                font-size: 10px;
            }

            :host(._compact) .slider-input {
                height: 16px;
                padding: 0 4px;
                font-size: 10px;
                border-radius: 4px;
            }

            :host(._compact) .slider-input-button {
                width: 16px;
                height: 16px;
                margin-left: 4px;
                font-size: 10px;
                border-radius: 4px;
            }

            :host(._compact) .folder {
                border-left-width: 1.5px;
            }

            :host(._compact) .folder-title {
                padding: 4px 8px;
                padding-left: 22px;
                font-size: 10px;
            }

            :host(._compact) .folder-title .triangle {
                left: 8px;
                width: 8px;
                height: 8px;
            }

            :host(._compact) .folder-copy {
                width: 16px;
                height: 16px;
                margin-left: 4px;
                opacity: 0.4;
            }

            :host(._compact) .folder-copy svg {
                width: 12px;
                height: 12px;
            }

            :host(._compact) .folder-reset svg {
                width: 11px;
                height: 11px;
            }

            /* Touch devices without hover: keep copy affordance visible */
            @media (hover: none) {
                .folder-copy {
                    opacity: 0.4;
                }
            }
        `;
        // Insert styles after copyright comment (which is first child)
        // If comment exists, insert after it; otherwise append to end
        const firstChild = this.shadowRoot.firstChild;
        if (firstChild && firstChild.nodeType === Node.COMMENT_NODE) {
            this.shadowRoot.insertBefore(style, firstChild.nextSibling);
        } else {
            this.shadowRoot.appendChild(style);
        }
    }

    /**
     * Toggles between dark and light theme
     * @returns {DHGui} - Returns this for chaining
     */
    toggleTheme() {
        if (this._theme === 'dark') {
            this._theme = 'light';
            this.$el.classList.add('_theme-light');
            if (this.$themeToggle) {
                this.$themeToggle.title = 'Switch to dark theme';
                this.$themeToggle.setAttribute('aria-label', 'Switch to dark theme');
            }
        } else {
            this._theme = 'dark';
            this.$el.classList.remove('_theme-light');
            if (this.$themeToggle) {
                this.$themeToggle.title = 'Switch to light theme';
                this.$themeToggle.setAttribute('aria-label', 'Switch to light theme');
            }
        }
        if (this._search && this._search.$host) {
            if (this._theme === 'light') {
                this._search.$host.classList.add('_theme-light');
            } else {
                this._search.$host.classList.remove('_theme-light');
            }
        }
        // Refresh pose canvases (colors depend on theme).
        this._refreshCanvasControllers();
        return this;
    }

    /**
     * Re-render canvas-backed controllers (pose / angle / …) after layout or theme changes.
     * @param {Folder|DHGui} [from=this] - Subtree root to walk (defaults to whole panel)
     */
    _refreshCanvasControllers(from = this) {
        const walk = (node) => {
            if (!node) return;
            if (Array.isArray(node.controllers)) {
                for (const c of node.controllers) {
                    if (
                        c &&
                        (c._type === 'pose2d' || c._type === 'pose3d' || c._type === 'angle' || c._type === 'joystick' || c._type === 'bezier' || c._type === 'gradient') &&
                        typeof c.updateDisplay === 'function'
                    ) {
                        c.updateDisplay();
                    }
                }
            }
            if (Array.isArray(node.folders)) {
                for (const f of node.folders) walk(f);
            }
        };
        walk(from);
    }

    /**
     * Opens the Spotlight-style search overlay
     * @returns {DHGui}
     */
    openSearch() {
        if (!this._searchEnabled) return this;
        if (!this._search) this._search = new SearchOverlay(this);
        this._search.open();
        return this;
    }

    /**
     * Closes the Spotlight-style search overlay
     * @returns {DHGui}
     */
    closeSearch() {
        if (!this._search) return this;
        this._search.close();
        return this;
    }

    _setupDrag() {
        let isPotentialDrag = false; // Track if mouse is down on title
        let isDragging = false;
        let startX, startY, startRight, startTop;
        let dragThreshold = 2; // Minimum distance to consider it a drag (2 pixels)
        let hasMoved = false;

        // Shake detection
        let shakeHistory = []; // Array of {x, y, time, deltaX}
        const shakeThreshold = 15; // Minimum horizontal distance for shake detection
        const shakeTimeWindow = 800; // Time window in ms for shake detection
        const shakeMinMovements = 2; // Minimum number of direction changes
        let shakeTriggered = false; // Flag to prevent multiple triggers

        const startDrag = (e) => {
            // Only drag from title, not from children
            if (e.target !== this.$title && !this.$title.contains(e.target)) {
                return;
            }
    // Don't start panel drag from title icon buttons
    if (
        (this.$themeToggle && (e.target === this.$themeToggle || this.$themeToggle.contains(e.target))) ||
        (this.$searchToggle && (e.target === this.$searchToggle || this.$searchToggle.contains(e.target))) ||
        (this.$localSave && (e.target === this.$localSave || this.$localSave.contains(e.target))) ||
        (this.$panelReset && (e.target === this.$panelReset || this.$panelReset.contains(e.target)))
    ) {
        return;
    }

            isPotentialDrag = true;
            isDragging = false;
            hasMoved = false;
            shakeHistory = [];
            shakeTriggered = false;

            // Get current position - use right and top
            const rect = this.$el.getBoundingClientRect();
            const styleRight = this.$el.style.right;
            if (styleRight && styleRight !== 'auto') {
                startRight = parseFloat(styleRight);
            } else {
                // Calculate from getBoundingClientRect if right is not explicitly set
                startRight = this._viewportSize().width - rect.right;
            }
            startTop = parseFloat(this.$el.style.top) || rect.top;

            const { x: clientX, y: clientY } = Utils.getPointerClient(e);
            startX = clientX;
            startY = clientY;

            // Record initial position
            shakeHistory.push({
                x: clientX,
                y: clientY,
                time: Date.now()
            });

            // Add document listeners only when dragging starts
            document.addEventListener('mousemove', drag);
            document.addEventListener('touchmove', drag, { passive: false });
            document.addEventListener('mouseup', stopDrag);
            document.addEventListener('touchend', stopDrag);
            document.addEventListener('touchcancel', stopDrag);

            // Mouse: prevent text selection. Touch: do NOT preventDefault on start —
            // that cancels the synthetic click / panel toggle on mobile.
            if (e.type === 'mousedown') {
                e.preventDefault();
            }
        };

        const drag = (e) => {
            if (!isPotentialDrag && !isDragging) return;

            const { x: clientX, y: clientY } = Utils.getPointerClient(e);

            const deltaX = clientX - startX;
            const deltaY = clientY - startY;

            // Finger jitter is larger than mouse — use a higher threshold for touch.
            const threshold = e.touches || e.type === 'touchmove' ? 8 : dragThreshold;

            // Check if we've moved enough to consider it a drag
            if (!isDragging && (Math.abs(deltaX) > threshold || Math.abs(deltaY) > threshold)) {
                // Activate dragging only after moving more than threshold
                isDragging = true;
                hasMoved = true;
                this.$el.classList.add('_dragging');
            }

            if (!isDragging) return;

            // Calculate new position using right and top
            // When dragging left (deltaX > 0), right increases
            // When dragging right (deltaX < 0), right decreases
            let newRight = startRight - deltaX;
            let newTop = startTop + deltaY;

            // Don't restrict during dragging - allow free movement
            // Round values to integers
            this.$el.style.right = Math.round(newRight) + 'px';
            this.$el.style.top = Math.round(newTop) + 'px';
            this.$el.style.left = 'auto';
            this.$el.style.bottom = 'auto';

            // Record movement for shake detection (only horizontal movements)
            const now = Date.now();

            // Only record if there's significant horizontal movement
            if (Math.abs(deltaX) > shakeThreshold) {
                shakeHistory.push({
                    x: clientX,
                    y: clientY,
                    time: now,
                    deltaX: deltaX
                });
            }

            // Keep only recent history
            shakeHistory = shakeHistory.filter(point => now - point.time < shakeTimeWindow);

            // Check for shake during dragging (not after release)
            if (!shakeTriggered && hasMoved && detectShake()) {
                shakeTriggered = true;
                this._toggleFoldersByShake();
            }

            e.preventDefault();
        };

        const detectShake = () => {
            if (shakeHistory.length < shakeMinMovements + 1) return false;

            let directionChanges = 0;
            let lastDirection = null;

            // Check for horizontal direction changes
            for (let i = 1; i < shakeHistory.length; i++) {
                const prev = shakeHistory[i - 1];
                const curr = shakeHistory[i];

                // Only consider horizontal movement
                const dx = curr.deltaX - prev.deltaX;

                // Determine horizontal direction based on change in deltaX
                let direction = null;
                if (Math.abs(dx) > shakeThreshold * 0.5) {
                    direction = dx > 0 ? 'right' : 'left';
                }

                if (direction && lastDirection && lastDirection !== direction) {
                    directionChanges++;
                }
                if (direction) {
                    lastDirection = direction;
                }
            }

            return directionChanges >= shakeMinMovements;
        };

        const stopDrag = (e) => {
            if (isPotentialDrag || isDragging) {
                const wasTap = !hasMoved;
                const isTouchEnd = e && (e.type === 'touchend' || e.type === 'touchcancel');

                isPotentialDrag = false;
                isDragging = false;
                this.$el.classList.remove('_dragging');

                // Remove document listeners when dragging stops
                document.removeEventListener('mousemove', drag);
                document.removeEventListener('touchmove', drag);
                document.removeEventListener('mouseup', stopDrag);
                document.removeEventListener('touchend', stopDrag);
                document.removeEventListener('touchcancel', stopDrag);

                // After dragging, ensure panel is within viewport boundaries
                if (hasMoved) {
                    this.constrainToViewport();
                }

                // Mark that we were dragging if we actually moved
                if (hasMoved) {
                    this._wasDragging = true;
                    // Prevent click event from firing
                    if (e) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    // Reset flag after a short delay
                    setTimeout(() => {
                        this._wasDragging = false;
                    }, 200);
                } else if (isTouchEnd && wasTap && !shakeTriggered) {
                    // Mobile: touchmove guards / missing click — expand/collapse on title tap.
                    this.toggle();
                    // Suppress a late synthetic click if the browser still emits one.
                    this._wasDragging = true;
                    setTimeout(() => {
                        this._wasDragging = false;
                    }, 300);
                }
            }
        };

        this.$title.addEventListener('mousedown', startDrag);
        this.$title.addEventListener('touchstart', startDrag, { passive: false });
    }

    /**
     * Shake gesture handler: collapses the whole folder tree (remembering which folders
     * were open, nested ones included), or restores exactly that set on the next shake.
     * Bulk expansions skip per-folder scroll-into-view so the panel doesn't jump to the
     * last expanded folder.
     */
    _toggleFoldersByShake() {
        if (this._closed) {
            // Fully collapsed panel: shake expands the panel and every folder, nested included
            this._shakeOpenFolders = null;
            this.expandAll();
            return;
        }

        const hasOpenTopLevel = this.folders.some((folder) => !folder._closed);
        if (hasOpenTopLevel) {
            const open = [];
            const collect = (container) => {
                container.folders.forEach((folder) => {
                    // Only folders that are actually open through their visible ancestors
                    if (folder._closed) return;
                    open.push(folder);
                    collect(folder);
                });
            };
            collect(this);
            this._shakeOpenFolders = open;
            // Collapse nested folders together with their parents so the next shake
            // reopens only what was actually open
            this.folders.forEach((folder) => folder.collapseAll());
            return;
        }

        const remembered = this._shakeOpenFolders;
        this._shakeOpenFolders = null;

        if (remembered && remembered.length) {
            // Parents come first in the collected order, so expanding restores the tree
            remembered.forEach((folder) => {
                if (folder._closed) folder.expand(false);
            });
            return;
        }

        // No remembered state (everything was closed before): open all top-level folders
        this.folders.forEach((folder) => folder.expand(false));
    }

    _hasOpenFolders() {
        // Check if any folder is open (recursively)
        const checkFolder = (folder) => {
            if (!folder._closed) return true;
            return folder.folders.some(subFolder => checkFolder(subFolder));
        };
        return this.folders.some(folder => checkFolder(folder));
    }

    _setupResize() {
        // Left resize handle only
        const resizeHandleLeft = document.createElement('div');
        resizeHandleLeft.classList.add('resize-handle');
        this.$wrapper.appendChild(resizeHandleLeft);

        let isResizing = false;
        let startX, startWidth;

        const startResize = (e) => {
            isResizing = true;
            // Get current wrapper width
            startWidth = this.$wrapper.offsetWidth || parseFloat(this.$wrapper.style.width) || this._width;
            const { x: clientX } = Utils.getPointerClient(e);
            startX = clientX;

            this.$el.classList.add('_resizing');

            // Add document listeners only when resizing starts
            document.addEventListener('mousemove', resize);
            document.addEventListener('touchmove', resize, { passive: false });
            document.addEventListener('mouseup', stopResize);
            document.addEventListener('touchend', stopResize);
            document.addEventListener('touchcancel', stopResize);

            e.preventDefault();
        };

        const resize = (e) => {
            if (!isResizing) return;

            const { x: clientX } = Utils.getPointerClient(e);
            const deltaX = clientX - startX;

            const minWidth = MIN_WIDTH;
            const viewportWidth = this._viewportSize().width;
            const minMargin = this._isCompactViewport() ? 8 : 20;

            // Resizing from left: when dragging right (deltaX > 0), decrease width
            // When dragging left (deltaX < 0), increase width
            let newWidth = startWidth - deltaX;

            // Constrain width (min-width and max-width are set in CSS, but we also check here)
            // Max width is limited by CSS max-width (960px), viewport and current right position
            const rect = this.$el.getBoundingClientRect();
            const currentRight = parseFloat(this.$el.style.right) || (viewportWidth - rect.right);
            const maxWidthByViewport = viewportWidth - currentRight - minMargin;
            const maxWidthByCSS = 960; // CSS max-width
            const maxWidth = Math.min(maxWidthByViewport, maxWidthByCSS);

            newWidth = Math.max(minWidth, Math.min(newWidth, maxWidth));

            // Change wrapper width only
            this.$wrapper.style.width = newWidth + 'px';
            this._width = newWidth;

            e.preventDefault();
        };

        const stopResize = () => {
            if (isResizing) {
                isResizing = false;
                this.$el.classList.remove('_resizing');
                this._syncCompactMode();

                // Width/compact density can change panel height — keep it inside the viewport.
                requestAnimationFrame(() => {
                    if (!this._hidden) {
                        this.constrainToViewport();
                    }
                });

                // Remove document listeners when resizing stops
                document.removeEventListener('mousemove', resize);
                document.removeEventListener('touchmove', resize);
                document.removeEventListener('mouseup', stopResize);
                document.removeEventListener('touchend', stopResize);
                document.removeEventListener('touchcancel', stopResize);
            }
        };

        resizeHandleLeft.addEventListener('mousedown', startResize);
        resizeHandleLeft.addEventListener('touchstart', startResize, { passive: false });
    }

    _setupScrollMasks() {
        const updateMasks = () => {
            const scrollTop = this.$children.scrollTop;
            const scrollHeight = this.$children.scrollHeight;
            const clientHeight = this.$children.clientHeight;
            const maxScroll = scrollHeight - clientHeight;

            // Show/hide top mask
            if (scrollTop > 0) {
                this.$scrollMaskTop.style.opacity = '1';
            } else {
                this.$scrollMaskTop.style.opacity = '0';
            }

            // Show/hide bottom mask
            if (scrollTop < maxScroll - 1) { // -1 for floating point precision
                this.$scrollMaskBottom.style.opacity = '1';
            } else {
                this.$scrollMaskBottom.style.opacity = '0';
            }
        };

        // Update masks on scroll
        this.$children.addEventListener('scroll', updateMasks);

        // Initial update (panel ResizeObserver in constructor also keeps this in sync)
        this._updateScrollMasks = updateMasks;
        updateMasks();
    }

    _setupDragToScroll() {
        let isScrolling = false;
        let isPotentialScroll = false;
        let startY, startScrollTop, startX;
        let dragThreshold = 5;
        let hasMoved = false;
        let scrollThreshold = 3; // Minimum scroll distance to consider it a scroll
        let maxScrollChange = 0; // Maximum change in scrollTop
        // Overscroll (rubber-band) like Mac: resistance when dragging past edges
        const overscrollResistance = 1.25; // sqrt factor: pull 100px -> ~40px visible
        let currentOverscrollY = 0;

        const applyOverscrollTransform = (offsetY) => {
            currentOverscrollY = offsetY;
            this.$children.style.transform = offsetY ? `translateY(${offsetY}px)` : '';
        };

        const removeScrollListeners = () => {
            document.removeEventListener('mousemove', scroll);
            document.removeEventListener('touchmove', scroll);
            document.removeEventListener('mouseup', stopScroll);
            document.removeEventListener('touchend', stopScroll);
            document.removeEventListener('touchcancel', stopScroll);
        };

        const startScroll = (e) => {
            // Don't start scroll on title (it's used for dragging the panel)
            const target = e.target;
            if (target === this.$title || this.$title.contains(target)) {
                return;
            }

            // Don't start scroll on slider track (it has its own drag handler)
            if (target.closest?.('.slider-track')) {
                return;
            }

            // Don't start scroll on the select trigger (it opens a menu)
            if (target.closest?.('.select')) {
                return;
            }

            // Don't steal resize handle
            if (target.closest?.('.resize-handle')) {
                return;
            }

            // Check if content is scrollable
            if (this.$children.scrollHeight <= this.$children.clientHeight) {
                return;
            }

            // Initialize potential scroll - will activate only if user drags
            isPotentialScroll = true;
            hasMoved = false;
            maxScrollChange = 0;
            currentOverscrollY = 0;
            applyOverscrollTransform(0);
            this.$children.style.transition = '';
            const { x: clientX, y: clientY } = Utils.getPointerClient(e);
            startX = clientX;
            startY = clientY;
            startScrollTop = this.$children.scrollTop;

            // Add document listeners only when scrolling starts
            document.addEventListener('mousemove', scroll);
            document.addEventListener('touchmove', scroll, { passive: false });
            document.addEventListener('mouseup', stopScroll);
            document.addEventListener('touchend', stopScroll);
            document.addEventListener('touchcancel', stopScroll);

            // Don't prevent default here - allow taps on checkboxes / buttons
        };

        const scroll = (e) => {
            if (!isPotentialScroll && !isScrolling) return;

            const { x: clientX, y: clientY } = Utils.getPointerClient(e);
            const deltaX = clientX - startX;
            const deltaY = clientY - startY;

            // Check if user has moved enough to consider it a drag
            if (isPotentialScroll && !isScrolling) {
                // Only activate scroll if vertical movement is significant
                // and vertical movement is greater than horizontal (to avoid conflicts with sliders)
                if (Math.abs(deltaY) > dragThreshold && Math.abs(deltaY) > Math.abs(deltaX)) {
                    // Check if input is focused and user is typing (not dragging)
                    const activeElement = document.activeElement;
                    if (activeElement &&
                        (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') &&
                        this.shadowRoot.contains(activeElement)) {
                        // If input is focused, check if user is selecting text (shift key or text selection)
                        if (window.getSelection().toString().length > 0) {
                            // User is selecting text, don't scroll
                            return;
                        }
                        // If input has text selection, don't scroll
                        if (activeElement.selectionStart !== activeElement.selectionEnd) {
                            return;
                        }
                    }

                    // Activate scrolling
                    isScrolling = true;
                    isPotentialScroll = false;
                    hasMoved = true;
                    this.$el.classList.add('_scrolling');

                    // Blur any focused input to prevent text selection during scroll
                    if (document.activeElement &&
                        document.activeElement.tagName === 'INPUT' &&
                        this.shadowRoot.contains(document.activeElement)) {
                        document.activeElement.blur();
                    }
                } else if (Math.abs(deltaX) > dragThreshold || Math.abs(deltaY) > dragThreshold) {
                    // User moved but not enough vertically or moved horizontally - cancel potential scroll
                    isPotentialScroll = false;
                    // Remove scrolling class if it was added
                    this.$el.classList.remove('_scrolling');
                    removeScrollListeners();
                    return;
                }
            }

            if (!isScrolling) return;

            const currentDeltaY = clientY - startY;
            // Invert deltaY for natural scrolling (drag down = scroll down)
            const newScrollTop = startScrollTop - currentDeltaY;
            const maxScroll = this.$children.scrollHeight - this.$children.clientHeight;

            let actualScrollTop;
            let overscrollOffsetY = 0;
            if (newScrollTop < 0) {
                // Overscroll at top: resist with damping (like Mac rubber-band)
                actualScrollTop = 0;
                const rawPull = -newScrollTop;
                overscrollOffsetY = Math.sqrt(rawPull) * overscrollResistance;
            } else if (newScrollTop > maxScroll) {
                // Overscroll at bottom
                actualScrollTop = maxScroll;
                const rawPull = newScrollTop - maxScroll;
                overscrollOffsetY = -Math.sqrt(rawPull) * overscrollResistance;
            } else {
                actualScrollTop = newScrollTop;
            }

            this.$children.scrollTop = actualScrollTop;
            applyOverscrollTransform(overscrollOffsetY);

            // Track maximum scroll change (absolute value)
            const scrollChange = Math.abs(actualScrollTop - startScrollTop);
            if (scrollChange > maxScrollChange) {
                maxScrollChange = scrollChange;
            }

            e.preventDefault();
        };

        const stopScroll = () => {
            if (isScrolling || isPotentialScroll) {
                // Check if we scrolled more than threshold (in any direction)
                if (maxScrollChange > scrollThreshold) {
                    this._wasScrolling = true;
                    // Reset flag after a short delay
                    setTimeout(() => {
                        this._wasScrolling = false;
                    }, 200);
                }

                // Snap back overscroll with animation (Mac-like)
                if (currentOverscrollY !== 0) {
                    const duration = 250;
                    const easing = 'cubic-bezier(0.25, 0.1, 0.25, 1)';
                    this.$children.style.transition = `transform ${duration}ms ${easing}`;
                    applyOverscrollTransform(0);
                    setTimeout(() => {
                        this.$children.style.transition = '';
                    }, duration + 20);
                }

                // Remove scrolling class
                this.$el.classList.remove('_scrolling');

                removeScrollListeners();

                isScrolling = false;
                isPotentialScroll = false;
                hasMoved = false;
                maxScrollChange = 0;
                currentOverscrollY = 0;
                this.$el.style.cursor = '';
            }
        };

        this.$children.addEventListener('mousedown', startScroll);
        this.$children.addEventListener('touchstart', startScroll, { passive: false });
    }

    /**
     * Creates a new folder (nested group) in the panel
     * @param {string} name - Folder name
     * @param {object} [boundData] - Optional live data object for the copy button
     * @returns {Folder} - Returns the created Folder instance
     */
    folder(name, boundData = null) {
        return new Folder(this, name, boundData);
    }

    /**
     * Creates an integer controller (slider with number input)
     * @param {string} name - Controller name/label
     * @param {number} value - Initial value (default: 0)
     * @param {number} min - Minimum value (optional)
     * @param {number} max - Maximum value (optional)
     * @returns {IntController} - Returns the created IntController instance
     */
    int(name, value = 0, min, max) {
        return new IntController(this, name, value, min, max);
    }

    /**
     * Creates a float controller (slider with number input)
     * @param {string} name - Controller name/label
     * @param {number} value - Initial value (default: 0)
     * @param {number} min - Minimum value (optional)
     * @param {number} max - Maximum value (optional)
     * @returns {FloatController} - Returns the created FloatController instance
     */
    float(name, value = 0, min, max) {
        return new FloatController(this, name, value, min, max);
    }

    /**
     * Creates a color controller (color picker with hex input)
     * @param {string} name - Controller name/label
     * @param {string} value - Initial color value in hex format (default: '#ffffff')
     * @returns {ColorController} - Returns the created ColorController instance
     */
    color(name, value = '#ffffff') {
        return new ColorController(this, name, value);
    }

    /**
     * Creates a button controller
     * @param {string} name - Button label
     * @param {Function} callback - Function to call when button is clicked
     * @returns {ButtonController} - Returns the created ButtonController instance
     */
    button(name, callback) {
        return new ButtonController(this, name, callback);
    }

    /**
     * Creates a select controller (dropdown)
     * @param {string} name - Controller name/label
     * @param {Array|Object} values - Array of values or object with key-value pairs
     * @param {*} [selectedValue] - Initial selected value. If not provided or not found in values, first element will be used
     * @returns {SelectController} - Returns the created SelectController instance
     */
    select(name, values, selectedValue) {
        return new SelectController(this, name, values, selectedValue);
    }

    /**
     * Creates a checkbox controller
     * @param {string} name - Controller name/label
     * @param {boolean} value - Initial checked state (default: false)
     * @returns {CheckboxController} - Returns the created CheckboxController instance
     */
    checkbox(name, value = false) {
        return new CheckboxController(this, name, value);
    }

    /**
     * Creates a text display controller (read-only)
     * @param {string} value - Text to display (default: '')
     * @returns {TextController} - Returns the created TextController instance
     */
    text(value = '') {
        return new TextController(this, value);
    }

    /**
     * Creates an image display controller (read-only)
     * @param {string|HTMLImageElement} src - Image URL or reference to HTMLImageElement
     * @returns {ImageController} - Returns the created ImageController instance
     */
    image(src) {
        return new ImageController(this, src);
    }

    /**
     * Live HTMLCanvasElement preview (same layout as image()).
     * @param {HTMLCanvasElement} canvas
     * @returns {CanvasController}
     */
    canvas(canvas) {
        return new CanvasController(this, canvas);
    }

    /**
     * 2D pose pad (unit square 0..1). Value: { x, y }.
     * @param {string} name
     * @param {{ x?: number, y?: number }} [value]
     * @returns {Pose2DController}
     */
    pose2d(name, value = { x: 0.5, y: 0.5 }) {
        return new Pose2DController(this, name, value);
    }

    /**
     * 3D orientation cube. Value: unit quaternion { x, y, z, w }.
     * @param {string} name
     * @param {{ x?: number, y?: number, z?: number, w?: number }} [value]
     * @returns {Pose3DController}
     */
    pose3d(name, value = { x: 0, y: 0, z: 0, w: 1 }) {
        return new Pose3DController(this, name, value);
    }

    /**
     * Angle dial. Value: radians in [0, 2π); 0 = +X, counterclockwise.
     * @param {string} name
     * @param {number} [value=0]
     * @returns {AngleController}
     */
    angle(name, value = 0) {
        return new AngleController(this, name, value);
    }

    /**
     * Joystick pad (unit disk). Value: { x, y } in [-1, 1], clamped to circle.
     * @param {string} name
     * @param {{ x?: number, y?: number }} [value]
     * @returns {JoystickController}
     */
    joystick(name, value = { x: 0, y: 0 }) {
        return new JoystickController(this, name, value);
    }

    /**
     * Cubic-bezier easing editor. Value: { x1, y1, x2, y2 } (CSS cubic-bezier).
     * @param {string} name
     * @param {{ x1?: number, y1?: number, x2?: number, y2?: number }} [value]
     * @returns {BezierController}
     */
    bezier(name, value = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }) {
        return new BezierController(this, name, value);
    }

    /**
     * Dual-thumb range. Value: { min, max } within [boundMin, boundMax].
     * @param {string} name
     * @param {{ min?: number, max?: number }} [value]
     * @param {number} [boundMin=0]
     * @param {number} [boundMax=1]
     * @returns {RangeController}
     */
    range(name, value = { min: 0.25, max: 0.75 }, boundMin = 0, boundMax = 1) {
        return new RangeController(this, name, value, boundMin, boundMax);
    }

    /**
     * Gradient stops editor. Value: [{ offset, color }, ...].
     * @param {string} name
     * @param {{ offset: number, color: string }[]} [value]
     * @returns {GradientController}
     */
    gradient(name, value) {
        return new GradientController(this, name, value);
    }

    /**
     * Toggles panel visibility (expand/collapse)
     * @returns {DHGui} - Returns this for chaining
     */
    toggle() {
        if (this._closed) {
            this.expand();
        } else {
            this.collapse();
        }
        return this;
    }

    /**
     * Expands the panel (opens it if closed)
     * @returns {DHGui} - Returns this for chaining
     */
    expand() {
        if (this._closed) {
            this._closed = false;
            this.$el.classList.remove('_closed');
            Effects.slideDown(this.$children, () => {
                this.constrainToViewport();
                this._refreshCanvasControllers();
            });
            requestAnimationFrame(() => this._refreshCanvasControllers());
        }
        return this;
    }

    /**
     * Collapses the panel (closes it if open)
     * @returns {DHGui} - Returns this for chaining
     */
    collapse() {
        if (!this._closed) {
            this._closed = true;
            this.$el.classList.add('_closed');
            Effects.slideUp(this.$children);
        }
        return this;
    }

    /**
     * Opens the panel instantly (without animation)
     * @returns {DHGui} - Returns this for chaining
     */
    open() {
        if (this._closed) {
            this._closed = false;
            this.$el.classList.remove('_closed');
            this.$children.style.display = '';
            this.constrainToViewport();
            requestAnimationFrame(() => this._refreshCanvasControllers());
        }
        return this;
    }

    /**
     * Closes the panel instantly (without animation)
     * @returns {DHGui} - Returns this for chaining
     */
    close() {
        if (!this._closed) {
            this._closed = true;
            this.$el.classList.add('_closed');
            this.$children.style.display = 'none';
        }
        return this;
    }

    /**
     * Expands the panel and all nested folders
     * @returns {DHGui} - Returns this for chaining
     */
    expandAll() {
        this._closed = false;
        this.$el.classList.remove('_closed');
        Effects.slideDown(this.$children, () => {
            this.constrainToViewport();
            this._refreshCanvasControllers();
        });
        requestAnimationFrame(() => this._refreshCanvasControllers());
        this.folders.forEach(folder => folder.expandAll());

        return this;
    }

    /**
     * Collapses the panel and all nested folders
     * @returns {DHGui} - Returns this for chaining
     */
    collapseAll() {
        this._closed = true;
        this.$el.classList.add('_closed');
        Effects.slideUp(this.$children);
        this.folders.forEach(folder => folder.collapseAll());
        return this;
    }

    /**
     * Shows the panel (makes it visible) with fade-in effect
     * @returns {DHGui} - Returns this for chaining
     */
    show() {
        this._hidden = false;
        // Update positioning to ensure panel is visible
        this.constrainToViewport(true);
        // Add _visible class to trigger fade-in animation
        requestAnimationFrame(() => {
            this.$el.classList.add('_visible');
            this._refreshCanvasControllers();
        });
        return this;
    }

    /**
     * Hides the panel (makes it invisible)
     * @returns {DHGui} - Returns this for chaining
     */
    hide() {
        this._hidden = true;
        // Remove _visible class to trigger fade-out animation
        this.$el.classList.remove('_visible');
        // Remove _ease-position class as well since panel is hidden
        this.$el.classList.remove('_ease-position');
        return this;
    }

    /**
     * Removes all controllers and folders from the panel
     * @returns {DHGui} - Returns this for chaining
     */
    clear() {
        this.controllers.forEach(controller => controller.destroy());
        this.folders.forEach(folder => folder.destroy());
        this.controllers = [];
        this.folders = [];
        return this;
    }

    /**
     * Resets all controllers to their initial values
     * @returns {DHGui} - Returns this for chaining
     */
    reset() {
        this.controllers.forEach(controller => {
            if (controller.reset) {
                controller.reset();
            }
        });
        this.folders.forEach(folder => folder.reset());
        return this;
    }

    /**
     * Destroys the panel and removes it from the DOM
     * Clears all controllers and folders before removal
     */
    destroy() {
        if (this._localSaveTimer) {
            clearTimeout(this._localSaveTimer);
            this._localSaveTimer = null;
        }

        // Remove window resize listener
        if (this._handleWindowResize) {
            window.removeEventListener('resize', this._handleWindowResize);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', this._handleWindowResize);
                window.visualViewport.removeEventListener('scroll', this._handleWindowResize);
            }
            this._handleWindowResize = null;
        }

        // Remove outside click / tap listener
        if (this._handleOutsideClick) {
            document.removeEventListener('mousedown', this._handleOutsideClick, true);
            document.removeEventListener('touchstart', this._handleOutsideClick, true);
            this._handleOutsideClick = null;
        }

        if (this._blockHostTouchMove) {
            this.$el.removeEventListener('touchmove', this._blockHostTouchMove);
            this._blockHostTouchMove = null;
        }
        if (this._handleChildrenWheel) {
            this.$children.removeEventListener('wheel', this._handleChildrenWheel);
            this._handleChildrenWheel = null;
        }

        if (this._search) {
            this._search.destroy();
            this._search = null;
        }

        this.clear();
        if (this.$el.parentNode) {
            this.$el.parentNode.removeChild(this.$el);
        }
    }

    /**
     * Exports all controller values and folder structure to JSON
     * @returns {Object} - Object containing controllers and folders data
     */
    exportJSON() {
        const data = {
            controllers: {},
            folders: {}
        };
        this.controllers.forEach((controller) => {
            if (controller._type === 'canvas') return;
            data.controllers[controller._name] = controller._value;
        });
        this.folders.forEach(folder => {
            data.folders[folder._name] = folder.exportJSON();
        });
        return data;
    }

    /**
     * Snapshot of the whole panel as one data object (the same shape as a folder's
     * getDataObject()): controller values plus nested folders.
     * @returns {object}
     */
    getDataObject() {
        return this._collectControllerData();
    }

    /**
     * @returns {object}
     */
    _collectControllerData() {
        const obj = {};
        this.controllers.forEach((controller) => {
            if (
                controller._type === 'button' ||
                controller._type === 'canvas' ||
                controller._type === 'text' ||
                controller._type === 'image'
            ) {
                return;
            }
            if (controller._name == null || controller._name === '') return;
            obj[controller._name] = controller._value;
        });
        this.folders.forEach((folder) => {
            obj[folder._name] = folder.getDataObject();
        });
        return obj;
    }

    /**
     * Copies all panel data to the clipboard as a JS object literal, the same way a
     * folder's copy button does for its own subtree.
     * @returns {boolean}
     */
    copyData() {
        let text = '{}';
        try {
            text = Utils.formatJsDataValue(this.getDataObject());
        } catch {
            return false;
        }
        const btn = this.$localSave;
        const label = btn ? btn.title : '';
        const done = () => {
            if (!btn) return;
            btn.classList.add('_copied');
            btn.title = 'Copied!';
            window.setTimeout(() => {
                btn.classList.remove('_copied');
                btn.title = label;
            }, 900);
        };

        // Sync copy while the click is still a user gesture (see Utils.copyTextSync).
        const syncOk = Utils.copyTextSync(this.shadowRoot || document.body, text);
        if (syncOk) {
            done();
            return true;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => {});
            return true;
        }
        return false;
    }

    /**
     * @returns {Object|null} - Parsed panel state stored under the panel key
     */
    _readStoredLocal() {
        try {
            const raw = localStorage.getItem(this._localStorageKey);
            if (!raw) return null;
            const data = JSON.parse(raw);
            return data && typeof data === 'object' ? data : null;
        } catch (e) {
            console.error('Failed to read from localStorage:', e);
            return null;
        }
    }

    /**
     * Applies a stored value to a freshly created controller (start-up restore).
     * Deferred to a microtask so the controller is fully built and bound.
     * @param {Controller} controller
     */
    _registerLocalController(controller) {
        if (!this._autoSaveToLocalStorage || !this._localData) return;
        if (controller._type === 'canvas' || controller._type === 'button') return;
        queueMicrotask(() => {
            if (!this._autoSaveToLocalStorage) return;
            const stored = this._storedValueForController(controller);
            if (stored === undefined) return;
            // Image values may be DOM elements — only string sources round-trip as JSON
            if (controller._type === 'image' && typeof stored !== 'string') return;
            this._localApplying = true;
            try {
                controller.value(stored);
            } finally {
                this._localApplying = false;
            }
        });
    }

    /**
     * @param {Controller} controller
     * @returns {*} - Stored value for the controller path, or undefined
     */
    _storedValueForController(controller) {
        const data = this._localData;
        if (!data) return undefined;
        const chain = [];
        let parent = controller.parent;
        while (parent && parent !== this) {
            chain.unshift(parent._name);
            parent = parent.parent;
        }
        let node = data;
        for (const name of chain) {
            node = node.folders ? node.folders[name] : undefined;
            if (!node) return undefined;
        }
        if (!node.controllers) return undefined;
        return Object.prototype.hasOwnProperty.call(node.controllers, controller._name)
            ? node.controllers[controller._name]
            : undefined;
    }

    /**
     * Debounced auto-save after a controller value changed (only with autoSaveToLocalStorage).
     */
    _scheduleLocalSave() {
        if (!this._autoSaveToLocalStorage || this._localApplying) return;
        clearTimeout(this._localSaveTimer);
        this._localSaveTimer = setTimeout(() => {
            this._localSaveTimer = null;
            this.saveLocal();
        }, LOCAL_SAVE_DEBOUNCE_MS);
    }

    /**
     * Saves panel state to localStorage
     * @param {string} [storageKey] - Key to use in localStorage (default: options.localStorageKey or 'DHGuiStorage')
     * @returns {boolean} - True if save was successful, false otherwise
     */
    saveLocal(storageKey = this._localStorageKey) {
        try {
            const json = JSON.stringify(this.exportJSON());
            localStorage.setItem(storageKey, json);
            if (storageKey === this._localStorageKey) {
                this._localData = JSON.parse(json);
            }
            return true;
        } catch (e) {
            console.error('Failed to save to localStorage:', e);
            return false;
        }
    }

    /**
     * Loads panel state from localStorage
     * @param {string} [storageKey] - Key to use in localStorage (default: options.localStorageKey or 'DHGuiStorage')
     * @returns {boolean} - True if load was successful, false otherwise
     */
    loadLocal(storageKey = this._localStorageKey) {
        try {
            const data = localStorage.getItem(storageKey);
            if (data) {
                const json = JSON.parse(data);
                this._localApplying = true;
                try {
                    this.loadJSON(json);
                } finally {
                    this._localApplying = false;
                }
                if (storageKey === this._localStorageKey) {
                    this._localData = json;
                }
                return true;
            }
            return false;
        } catch (e) {
            console.error('Failed to load from localStorage:', e);
            return false;
        }
    }

    /**
     * Loads panel state from JSON object
     * @param {Object} data - Object containing controllers and folders data
     * @returns {DHGui} - Returns this for chaining
     */
    loadJSON(data) {
        if (data.controllers) {
            this.controllers.forEach(controller => {
                if (controller._type === 'canvas') return;
                if (data.controllers[controller._name] !== undefined) {
                    controller.value(data.controllers[controller._name]);
                }
            });
        }
        if (data.folders) {
            this.folders.forEach(folder => {
                if (data.folders[folder._name]) {
                    folder.loadJSON(data.folders[folder._name]);
                }
            });
        }
        return this;
    }

    /**
     * Import object structure and create GUI controls automatically
     * @param {Object} obj - Object to import
     * @param {Object} options - Options for import
     * @param {string} options.name - Name for the root folder (optional)
     * @param {Function} options.filter - Filter function to skip properties (key, value, obj) => boolean
     * @returns {Folder|DHGui} - Returns the created folder or this for chaining
     */
    import(obj, options = {}) {
        if (!obj || typeof obj !== 'object') {
            console.warn('DHGui.import: Invalid object provided');
            return this;
        }

        const filter = options.filter || ((key, value) => {
            // Skip private properties (starting with _)
            if (key.startsWith('_')) return false;
            // Skip functions unless explicitly wanted
            return true;
        });

        const importRecursive = (target, source, parentFolder) => {
            for (const key in source) {
                if (!source.hasOwnProperty(key)) continue;

                const value = source[key];

                // Apply filter
                if (!filter(key, value, source)) continue;

                // Handle different types
                if (typeof value === 'function') {
                    // Create button for functions
                    parentFolder.button(key, () => {
                        value.call(target);
                    });
                } else if (Utils.tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
                } else if (Utils.tryCreatePose3dController(parentFolder, target, key, value)) {
                    // Orientation quaternion { x, y, z, w }
                } else if (Utils.tryCreatePose2dController(parentFolder, target, key, value)) {
                    // Unit pose { x, y }
                } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    // Check if it's a plain object (not Date, RegExp, etc.)
                    if (value.constructor === Object) {
                        // Create folder for nested objects
                        const folder = parentFolder.folder(key, value);
                        importRecursive(target[key], value, folder);
                    }
                } else if (typeof value === 'number') {
                    // Determine if it's an integer or float
                    const isInteger = Number.isInteger(value);

                    // Calculate min/max based on value magnitude
                    let min, max;
                    const absValue = Math.abs(value);

                    if (absValue === 0) {
                        // Zero value - default range
                        min = -1;
                        max = 1;
                    } else if (absValue < 1) {
                        // Value in range 0-1 (e.g., 0.5, 0.75)
                        min = -1;
                        max = 1;
                    } else if (absValue < 10) {
                        // Value in range 1-10 (e.g., 5, 7.5)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else if (absValue < 100) {
                        // Value in range 10-100 (e.g., 50, 75)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else {
                        // Large values - use order of magnitude
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 5;
                        max = order * 5;
                    }

                    if (isInteger) {
                        const controller = parentFolder.int(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                } else if (typeof value === 'string') {
                    // Skip non-color strings (no string controller available)
                    console.debug(`DHGui.import: Skipping string property "${key}" (not a color)`);
                } else if (Array.isArray(value)) {
                    // Create select controller for arrays
                    const controller = parentFolder.select(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                }
            }
        };

        // Start import from root
        const rootFolder = options.name ? this.folder(options.name) : this;
        importRecursive(obj, obj, rootFolder);

        return rootFolder;
    }

    /**
     * Connect to an existing object and create GUI controls automatically
     * @param {Object} obj - Object to connect to
     * @param {number} level - Maximum nesting level (default: 4)
     * @returns {DHGui} - Returns this for chaining
     */
    connect(obj, level = 4) {
        if (!obj || typeof obj !== 'object') {
            console.warn('DHGui.connect: Invalid object provided');
            return this;
        }

        const connectRecursive = (target, source, parentFolder, currentLevel) => {
            // Stop if we've reached the maximum depth
            if (currentLevel >= level) {
                return;
            }

            for (const key in source) {
                if (!source.hasOwnProperty(key)) continue;

                const value = source[key];

                // Skip private properties (starting with _)
                if (key.startsWith('_')) continue;

                // Handle different types
                if (typeof value === 'function') {
                    // Create button for functions
                    parentFolder.button(key, () => {
                        value.call(target);
                    });
                } else if (Utils.tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
                } else if (Utils.tryCreatePose3dController(parentFolder, target, key, value)) {
                    // Orientation quaternion { x, y, z, w }
                } else if (Utils.tryCreatePose2dController(parentFolder, target, key, value)) {
                    // Unit pose { x, y }
                } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    // Check if it's a plain object (not Date, RegExp, etc.)
                    if (value.constructor === Object) {
                        // Create folder for nested objects
                        const folder = parentFolder.folder(key, value);
                        connectRecursive(target[key], value, folder, currentLevel + 1);
                    }
                } else if (typeof value === 'number') {
                    // Determine if it's an integer or float
                    const isInteger = Number.isInteger(value);

                    // Calculate min/max based on value magnitude
                    let min, max;
                    const absValue = Math.abs(value);

                    if (absValue === 0) {
                        // Zero value - default range
                        min = -1;
                        max = 1;
                    } else if (absValue < 1) {
                        // Value in range 0-1 (e.g., 0.5, 0.75)
                        min = -1;
                        max = 1;
                    } else if (absValue < 10) {
                        // Value in range 1-10 (e.g., 5, 7.5)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else if (absValue < 100) {
                        // Value in range 10-100 (e.g., 50, 75)
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 10;
                        max = order * 10;
                    } else {
                        // Large values - use order of magnitude
                        const order = Math.pow(10, Math.floor(Math.log10(absValue)));
                        min = -order * 5;
                        max = order * 5;
                    }

                    if (isInteger) {
                        const controller = parentFolder.int(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        controller.propertyKey(key);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                } else if (typeof value === 'string') {
                    // Skip non-color strings (no string controller available)
                } else if (Array.isArray(value)) {
                    // Create select controller for arrays
                    const controller = parentFolder.select(key, value);
                    controller.propertyKey(key);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                }
            }
        };

        // Start connection from root
        connectRecursive(obj, obj, this, 0);

        return this;
    }
}

DHGui.NONE = 0;
DHGui.NEW = 1;
DHGui.EXPERIMENTAL = 2;
DHGui.ESSENTIAL = 3;
DHGui.DANGEROUS = 4;

export default DHGui;