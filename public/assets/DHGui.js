// V 1.07

/*
© 2026 Michael Chistyakov https://michaelchistyakov.com
*/

/*
DHGui - Modern GUI Panel Utility

Usage:
    const gui = new DHGui('Settings', document.body);

    // Manual controllers
    gui.int('Speed', 5, 0, 10);
    gui.float('Intensity', 0.5);
    gui.color('Background', '#ff0000');
    gui.button('Reset', () => { console.log('Reset'); });
    gui.select('Mode', ['Option1', 'Option2']);
    gui.checkbox('Enabled', true);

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
    gui.constrainToViewport()

    // Controller methods
    const controller = gui.int('Value', 5);
    controller.value(10) // Set value
    controller.value() // Get value
    controller.onChange((value) => { console.log(value); })
    controller.show() / controller.hide()
    controller.destroy()
    controller.reset() // Reset to initial value

    // Interaction
    // Drag panel by title to move
    // Resize panel from left edge
    // Shake panel horizontally to toggle all folders
    // Fixed to the viewport (does not scroll with the page)
    // Touch-friendly; compact layout on narrow screens
*/

const SLIDE_DURATION_MS = 250;
/** Vertical slide offset (px) while folders open/close — keep small so content doesn't overlap the title. */
const SLIDE_Y_OFFSET_PX = 2;
/** Absolute minimum panel width (px). */
const DHGUI_MIN_WIDTH = 148;
/** Viewport width at/below which the panel uses compact (mobile) metrics. */
const DHGUI_COMPACT_MAX_WIDTH = 640;

/**
 * Client coordinates from mouse or touch event (including touchend via changedTouches).
 * @param {MouseEvent|TouchEvent} e
 * @returns {{ x: number, y: number }}
 */
function getPointerClient(e) {
    if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if (e.changedTouches && e.changedTouches.length > 0) {
        return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
}

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * SimpleTweener - animates object properties via requestAnimationFrame.
 * add(tween) / remove(target) to control tweens.
 */
const SimpleTweener = {
    _tweens: [],
    _rafId: null,

    to(obj, props, durationMs, onUpdate, onComplete, easing = (t) => t) {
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
    },

    add(tween) {
        this.remove(tween.obj);
        tween.startTime = performance.now();
        this._tweens.push(tween);
        if (this._rafId === null) {
            this._rafId = requestAnimationFrame(() => this._tick());
        }
    },

    remove(target) {
        this._tweens = this._tweens.filter((t) => t.obj !== target);
    },

    _tick() {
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
    },
};

function triggerView(target) {
    const c = target.style.willChange;
    target.style.willChange = '';
    target.offsetWidth;
    target.style.willChange = c;
}

/**
 * Slides down (expands) an element with height animation
 * @param {HTMLElement} target - Element to show
 * @param {Function} [handler] - Optional callback function called after animation
 */
function slideDown(target, handler) {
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

    const duration = SLIDE_DURATION_MS;
    target.style.display = 'block';
    target.style.overflow = 'hidden';
    target.style.height = 'auto';
    target.offsetHeight;
    ctrl.fullHeight = target.scrollHeight;
    target.style.maxHeight = '0';
    target.offsetHeight;

    if (ctrl.fullHeight <= 0) {
        target.style.maxHeight = '';
        target.style.overflow = '';
        target.style.display = '';
        ctrl.value = 1;
        if (handler && typeof handler === 'function') handler();
        return;
    }

    SimpleTweener.to(
        ctrl,
        { value: 1 },
        duration,
        (value) => {
            target.style.maxHeight = value * ctrl.fullHeight + 'px';
            target.style.opacity = value;
            target.style.transform = `translateY(${ -SLIDE_Y_OFFSET_PX * (1-value) }px)`;
        },
        () => {
            target.style.maxHeight = '';
            target.style.overflow = '';
            target.style.display = ''; // keep visible (clear inline)
            target.style.opacity = '';
            target.style.transform = '';
            ctrl.value = 1;
            if (handler && typeof handler === 'function') handler();
        },
        easeInOutCubic
    );
}

/**
 * Slides up (collapses) an element with height animation
 * @param {HTMLElement} target - Element to hide
 * @param {Function} [handler] - Optional callback function called after animation
 */
function slideUp(target, handler) {
    if (!target) return;
    let ctrl = target.__slideController;
    if (!ctrl) {
        ctrl = target.__slideController = { value: 1, fullHeight: 0 };
    }
    if (ctrl.value <= 0) {
        target.style.display = 'none';
        if (handler && typeof handler === 'function') handler();
        return;
    }
    SimpleTweener.remove(ctrl);

    const duration = SLIDE_DURATION_MS;
    ctrl.fullHeight = target.scrollHeight;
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
            target.style.transform = `translateY(${ -SLIDE_Y_OFFSET_PX * (1-value) }px)`;
        },
        () => {
            target.style.maxHeight = '';
            target.style.overflow = '';
            target.style.display = 'none';
            target.style.opacity = '0';
            target.style.transform = '';
            ctrl.value = 0;

            triggerView(target);

            if (handler && typeof handler === 'function') handler();
        },
        easeInOutCubic
    );
}

// --- Controller ---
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
        this._onChange = null;
        this._min = undefined;
        this._max = undefined;

        this.$el = document.createElement('div');
        this.$el.classList.add('controller');
        this.$el.classList.add(`_${type}`);

        this.$name = document.createElement('div');
        this.$name.classList.add('controller-name');
        this.$name.textContent = name;

        this.$widget = document.createElement('div');
        this.$widget.classList.add('controller-widget');

        this.$el.appendChild(this.$name);
        this.$el.appendChild(this.$widget);

        this.parent.controllers.push(this);
        this.parent.$children.appendChild(this.$el);
    }

    /**
     * Gets or sets the controller name/label
     * @param {string} [value] - New name
     * @returns {string|Controller} - Current name, or this for chaining when setting
     */
    name(value) {
        if (value !== undefined) {
            this._name = value;
            this.$name.textContent = value;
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
            let val = parseInt(this.$input.value);
            if (isNaN(val)) val = this._value;
            if (this._min !== undefined) val = Math.max(val, this._min);
            if (this._max !== undefined) val = Math.min(val, this._max);
            this.value(val);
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
        const dragThreshold = 3; // Minimum movement to consider it a drag
        const clickDelay = 200; // Delay before changing value on click (to allow double-click)

        const startDrag = (e) => {
            // Prevent event bubbling
            e.stopPropagation();
            isDragging = true;
            hasMoved = false;
            const { x: clientX } = getPointerClient(e);
            startX = clientX;
            startValue = this._value;

            // Immediately update visual fill and value based on mouse position
            const rect = this.$sliderTrack.getBoundingClientRect();
            const clickX = clientX - rect.left;
            const trackWidth = rect.width;
            const percentage = Math.max(0, Math.min(1, clickX / trackWidth));

            if (this._min !== undefined && this._max !== undefined) {
                // Disable transition for instant visual feedback
                this.$sliderFill.style.transition = 'none';
                // Update visual fill immediately to show position under mouse
                this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage * 100)) + '%';

                // Immediately set value on click (no delay)
                const min = this._min !== undefined ? this._min : -100;
                const max = this._max !== undefined ? this._max : 100;
                const range = max - min;
                let newValue = min + (percentage * range);

                if (this.constructor.name === 'IntController') {
                    newValue = Math.round(newValue);
                }

                if (this._min !== undefined) newValue = Math.max(newValue, this._min);
                if (this._max !== undefined) newValue = Math.min(newValue, this._max);

                this.value(newValue);
                startValue = newValue;
            }

            // Add document listeners only when dragging starts
            document.addEventListener('mousemove', drag);
            document.addEventListener('touchmove', drag, { passive: false });
            document.addEventListener('mouseup', stopDrag);
            document.addEventListener('touchend', stopDrag);
            document.addEventListener('touchcancel', stopDrag);

            e.preventDefault();
        };

        const drag = (e) => {
            if (!isDragging) return;

            hasMoved = true;

            const { x: clientX } = getPointerClient(e);
            const rect = this.$sliderTrack.getBoundingClientRect();
            const clickX = clientX - rect.left;
            const trackWidth = rect.width;
            const percentage = Math.max(0, Math.min(1, clickX / trackWidth));

            const min = this._min !== undefined ? this._min : -100;
            const max = this._max !== undefined ? this._max : 100;
            const range = max - min;
            let newValue = min + (percentage * range);

            if (this.constructor.name === 'IntController') {
                newValue = Math.round(newValue);
            }

            if (this._min !== undefined) newValue = Math.max(newValue, this._min);
            if (this._max !== undefined) newValue = Math.min(newValue, this._max);

            this.value(newValue);
            e.preventDefault();
        };

        const stopDrag = (e) => {
            if (isDragging) {
                isDragging = false;
                // If user didn't move, restore fill to current value
                if (!hasMoved && this.$sliderFill) {
                    // Restore transition and update display to correct value
                    this.$sliderFill.style.transition = '';
                    this.updateDisplay();
                }
                // Reset hasMoved after a short delay to allow click handler to check it
                if (hasMoved && e) {
                    e.preventDefault();
                    e.stopPropagation();
                    setTimeout(() => {
                        hasMoved = false;
                    }, 100);
                } else {
                    hasMoved = false;
                }

                // Remove document listeners when dragging stops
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
        this.$input.value = this._value;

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
            let val = parseFloat(this.$input.value);
            if (isNaN(val)) val = this._value;
            if (this._min !== undefined) val = Math.max(val, this._min);
            if (this._max !== undefined) val = Math.min(val, this._max);
            this.value(val);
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
        const dragThreshold = 3; // Minimum movement to consider it a drag
        const clickDelay = 200; // Delay before changing value on click (to allow double-click)

        const startDrag = (e) => {
            // Prevent event bubbling
            e.stopPropagation();
            isDragging = true;
            hasMoved = false;
            const { x: clientX } = getPointerClient(e);
            startX = clientX;
            startValue = this._value;

            // Immediately update visual fill and value based on mouse position
            const rect = this.$sliderTrack.getBoundingClientRect();
            const clickX = clientX - rect.left;
            const trackWidth = rect.width;
            const percentage = Math.max(0, Math.min(1, clickX / trackWidth));

            if (this._min !== undefined && this._max !== undefined) {
                // Disable transition for instant visual feedback
                this.$sliderFill.style.transition = 'none';
                // Update visual fill immediately to show position under mouse
                this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage * 100)) + '%';

                // Immediately set value on click (no delay)
                const min = this._min !== undefined ? this._min : -100;
                const max = this._max !== undefined ? this._max : 100;
                const range = max - min;
                let newValue = min + (percentage * range);

                if (this.constructor.name === 'IntController') {
                    newValue = Math.round(newValue);
                }

                if (this._min !== undefined) newValue = Math.max(newValue, this._min);
                if (this._max !== undefined) newValue = Math.min(newValue, this._max);

                this.value(newValue);
                startValue = newValue;
            }

            // Add document listeners only when dragging starts
            document.addEventListener('mousemove', drag);
            document.addEventListener('touchmove', drag, { passive: false });
            document.addEventListener('mouseup', stopDrag);
            document.addEventListener('touchend', stopDrag);
            document.addEventListener('touchcancel', stopDrag);

            e.preventDefault();
        };

        const drag = (e) => {
            if (!isDragging) return;

            const { x: clientX } = getPointerClient(e);
            const deltaX = clientX - startX;

            if (Math.abs(deltaX) > dragThreshold) {
                hasMoved = true;
            }

            const rect = this.$sliderTrack.getBoundingClientRect();
            const trackWidth = rect.width;

            const min = this._min !== undefined ? this._min : -100;
            const max = this._max !== undefined ? this._max : 100;
            const range = max - min;

            const deltaValue = (deltaX / trackWidth) * range;
            let newValue = startValue + deltaValue;

            if (this._min !== undefined) newValue = Math.max(newValue, this._min);
            if (this._max !== undefined) newValue = Math.min(newValue, this._max);

            this.value(newValue);
            e.preventDefault();
        };

        const stopDrag = (e) => {
            if (isDragging) {
                isDragging = false;
                // If user didn't move, restore fill to current value
                if (!hasMoved && this.$sliderFill) {
                    // Restore transition and update display to correct value
                    this.$sliderFill.style.transition = '';
                    this.updateDisplay();
                }
                // Reset hasMoved after a short delay to allow click handler to check it
                if (hasMoved && e) {
                    e.preventDefault();
                    e.stopPropagation();
                    setTimeout(() => {
                        hasMoved = false;
                    }, 100);
                } else {
                    hasMoved = false;
                }

                // Remove document listeners when dragging stops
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
            // Remove transition during drag (will be added back in reset)
            if (!this.$sliderFill.style.transition) {
                this.$sliderFill.style.transition = '';
            }
            this.$sliderFill.style.width = Math.max(0, Math.min(100, percentage)) + '%';
        }
        this.$input.value = this._value.toFixed(this._decimals);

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

        this.$input = document.createElement('input');
        this.$input.type = 'color';
        this.$input.value = this._hexToColor(value);
        this.$input.tabIndex = -1;

        this.$text = document.createElement('input');
        this.$text.type = 'text';
        this.$text.value = this._hexToColor(value).toUpperCase(); // Display value in uppercase
        this.$text.tabIndex = -1;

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

        // Select all text on click
        this.$text.addEventListener('click', () => {
            this.$text.select();
        });

        // Stop event bubbling for keyboard events on text input
        this.$text.addEventListener('keydown', (e) => {
            e.stopPropagation();
        });
        this.$text.addEventListener('keyup', (e) => {
            e.stopPropagation();
        });

        // Hide color input when clicking outside (add listener only when text is focused)
        const hideColorInputOnOutsideClick = (e) => {
            if (!this.$text.contains(e.target) &&
                !this.$display.contains(e.target) &&
                !this.$input.contains(e.target)) {
                this.$text.blur();
                // Prevent any action on the clicked element
                e.preventDefault();
                e.stopPropagation();
            }
        };

        this.$text.addEventListener('focus', () => {
            document.addEventListener('click', hideColorInputOnOutsideClick, true);
        });

        this.$text.addEventListener('blur', () => {
            document.removeEventListener('click', hideColorInputOnOutsideClick, true);
        });

        this.$text.addEventListener('input', () => {
            const hex = this._hexToColor(this.$text.value);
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
        return colorToHex(value);
    }

    updateDisplay() {
        const hex = this._hexToColor(this._value);
        this.$input.value = hex;
        this.$text.value = hex.toUpperCase();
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

        this.$select = document.createElement('select');
        this.$select.tabIndex = -1;
        this._names.forEach((name, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = name;
            this.$select.appendChild(option);
        });

        this.$select.addEventListener('change', () => {
            const selectedIndex = parseInt(this.$select.value);
            this.value(this._values[selectedIndex]);
        });

        // Stop event bubbling for keyboard events on select
        this.$select.addEventListener('keydown', (e) => {
            e.stopPropagation();
        });
        this.$select.addEventListener('keyup', (e) => {
            e.stopPropagation();
        });

        this.$widget.appendChild(this.$select);
        this.updateDisplay();
    }

    updateDisplay() {
        const index = this._values.indexOf(this._value);
        if (index >= 0) {
            this.$select.value = index;
        }
    }
}

// --- CheckboxController ---
class CheckboxController extends Controller {
    constructor(parent, name, value = false) {
        super(parent, name, value, 'checkbox');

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

        this.$widget.appendChild(this.$input);
        this.updateDisplay();
    }

    updateDisplay() {
        this.$input.checked = this._value;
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

const FOLDER_COPY_ICON_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" shape-rendering="geometricPrecision"><path d="M5.5 2A1.5 1.5 0 0 0 4 3.5V4h-.5A1.5 1.5 0 0 0 2 5.5v7A1.5 1.5 0 0 0 3.5 14h7a1.5 1.5 0 0 0 1.5-1.5V12h.5A1.5 1.5 0 0 0 14 10.5v-7A1.5 1.5 0 0 0 12.5 2h-7zM5 3.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5H12V5.5A1.5 1.5 0 0 0 10.5 4H5v-.5zM3.5 5h7a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-7a.5.5 0 0 1 .5-.5z"/></svg>';

/**
 * @param {*} value
 * @returns {boolean}
 */
function isHexColorString(value) {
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
function isRgbColorObject(value) {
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
function isPackedColorNumber(value, key) {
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
function isColorValue(value, key) {
    return isHexColorString(value) || isRgbColorObject(value) || isPackedColorNumber(value, key);
}

/**
 * Convert supported color formats to `#rrggbb` for the color input.
 * @param {*} value
 * @returns {string}
 */
function colorToHex(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return '#' + (value & 0xffffff).toString(16).padStart(6, '0');
    }
    if (isRgbColorObject(value)) {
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
    }
    return '#ffffff';
}

/**
 * Convert `#rrggbb` back to the original color format used by the bound object.
 * @param {string} hex
 * @param {*} original
 * @returns {*}
 */
function hexToColorValue(hex, original) {
    const cleaned = String(hex).replace(/^#/, '').toLowerCase().padStart(6, '0').slice(-6);
    const packed = parseInt(cleaned, 16);

    if (typeof original === 'number') {
        return packed;
    }

    if (isRgbColorObject(original)) {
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
 * @returns {boolean} true if a color controller was created
 */
function tryCreateColorController(parentFolder, target, key, value) {
    if (!isColorValue(value, key)) return false;

    const original = value;
    const controller = parentFolder.color(key, colorToHex(value));
    controller.onChange((hex) => {
        const next = hexToColorValue(hex, original);
        if (isRgbColorObject(original) && target[key] && typeof target[key] === 'object') {
            Object.assign(target[key], next);
        } else {
            target[key] = next;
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
function formatJsDataValue(value, indent = 0) {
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
                return `${indentStr}    ${key}: ${formatJsDataValue(v, indent + 1)}`;
            });
        if (entries.length === 0) return '{}';
        return `{\n${entries.join(',\n')}\n${indentStr}}`;
    }
    return JSON.stringify(value);
}

// --- Folder ---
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
        this.$triangle = document.createElement('div');
        this.$triangle.classList.add('triangle');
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
        this.$copyBtn.title = 'Copy folder data';
        this.$copyBtn.setAttribute('aria-label', 'Copy folder data');
        this.$copyBtn.innerHTML = FOLDER_COPY_ICON_SVG;
        this.$copyBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.copyData();
        });
        this.$title.appendChild(this.$copyBtn);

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
        const data = this.getDataObject();
        const text = formatJsDataValue(data);
        const done = () => {
            this.$copyBtn.classList.add('_copied');
            this.$copyBtn.title = 'Copied!';
            window.setTimeout(() => {
                this.$copyBtn.classList.remove('_copied');
                this.$copyBtn.title = 'Copy folder data';
            }, 900);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => {
                this._copyDataFallback(text, done);
            });
            return true;
        }
        return this._copyDataFallback(text, done);
    }

    /**
     * @param {string} text
     * @param {() => void} [onDone]
     * @returns {boolean}
     */
    _copyDataFallback(text, onDone) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            if (ok && onDone) onDone();
            return ok;
        } catch {
            return false;
        }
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
     * Toggles folder expand/collapse
     */
    toggle() {
        this._closed = !this._closed;
        if (this._closed) {
            this.$el.classList.add('_closed');
            slideUp(this.$children);
        } else {
            this.$el.classList.remove('_closed');
            slideDown(this.$children, () => {
                if (this.root && this.root.constrainToViewport) {
                    this.root.constrainToViewport();
                }
            });
        }
    }

    /**
     * Expands the folder (opens it if closed)
     * @returns {Folder} - Returns this for chaining
     */
    expand() {
        if (this._closed) {
            this._closed = false;
            this.$el.classList.remove('_closed');
            slideDown(this.$children, () => {
                if (this.root && this.root.constrainToViewport) {
                    this.root.constrainToViewport();
                }
            });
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
            slideUp(this.$children);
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
            if (this.root && this.root.constrainToViewport) {
                this.root.constrainToViewport();
            }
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
        slideDown(this.$children, () => {
            if (this.root && this.root.constrainToViewport) {
                this.root.constrainToViewport();
            }
        });
        this.folders.forEach(folder => folder.expandAll());
    }

    /**
     * Collapses this folder and all nested folders
     */
    collapseAll() {
        this._closed = true;
        this.$el.classList.add('_closed');
        slideUp(this.$children);
        this.folders.forEach(folder => folder.collapseAll());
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
                } else if (tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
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
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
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
     * @param {number} width - Initial panel width in pixels (default: 280)
     */
    constructor(title = 'DHGui', container = document.body, width = 280) {
        this._title = title;
        this._container = container;
        this._width = width;
        this._hidden = false;
        this._closed = false;
        this._theme = 'dark'; // 'dark' or 'light'
        this.root = this; // Reference to root DHGui instance
        this.controllers = [];
        this.folders = [];
        this.activeInput = null; // Track active input element for outside click handling

        // Create DOM structure (host element)
        this.$el = document.createElement('div');
        this.$el.classList.add('dh-gui');

        // Create Shadow Root for style isolation
        this.shadowRoot = this.$el.attachShadow({ mode: 'closed' });

        // Add copyright comment to shadow root (will be first element)
        const copyrightComment = document.createComment('© 2026 Michael Chistyakov https://michaelchistyakov.com');
        this.shadowRoot.appendChild(copyrightComment);

        // Inject styles into shadow root (after copyright comment)
        this._injectStyles();

        this.$title = document.createElement('div');
        this.$title.classList.add('title');

        // Create triangle icon
        this.$triangle = document.createElement('div');
        this.$triangle.classList.add('triangle');
        this.$title.appendChild(this.$triangle);

        // Add title text (wrapped in span for text truncation)
        const titleTextSpan = document.createElement('span');
        titleTextSpan.textContent = title;
        titleTextSpan.classList.add('title-text');
        this.$title.appendChild(titleTextSpan);

        // Create theme toggle button
        this.$themeToggle = document.createElement('div');
        this.$themeToggle.classList.add('theme-toggle');
        this.$themeToggle.title = 'Switch to light theme';
        this.$themeToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleTheme();
        });

        this.$title.appendChild(this.$themeToggle);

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
        // Compact: half the viewport, but never below DHGUI_MIN_WIDTH.
        const initialWidth = this._isCompactViewport()
            ? Math.max(DHGUI_MIN_WIDTH, window.innerWidth * 0.5)
            : this._width;
        this._width = this._clampWidthValue(initialWidth);
        this.$wrapper.style.width = this._width + 'px';

        // Add to container
        this._container.appendChild(this.$el);

        // Track dragging state for toggle prevention
        this._wasDragging = false;
        // Track scrolling state to prevent folder clicks after scrolling
        this._wasScrolling = false;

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
        } else {
            this.$el.classList.remove('_closed');
        }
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
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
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
        return window.innerWidth <= DHGUI_COMPACT_MAX_WIDTH;
    }

    /**
     * @param {number} width
     * @returns {number}
     */
    _clampWidthValue(width) {
        const margin = this._isCompactViewport() ? 8 : 20;
        const minWidth = DHGUI_MIN_WIDTH;
        const maxWidth = Math.min(960, Math.max(minWidth, window.innerWidth - margin * 2));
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
            }

            :host {
                position: fixed;
                top: 20px;
                right: 20px;
                width: auto;
                min-width: ${DHGUI_MIN_WIDTH}px;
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
                z-index: 10000;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                touch-action: none;
                -webkit-tap-highlight-color: transparent;
                overscroll-behavior: none;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, box-shadow 0.35s ease-out, color 0.35s ease-out, opacity 0.15s ease-out, transform 0.15s ease-out;
                opacity: 0;
                pointer-events: none;
                transform: scale(0.99);
            }

            /* Visible panel - opacity transition and pointer-events */
            :host(._visible) {
                opacity: 1;
                pointer-events: auto;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, box-shadow 0.35s ease-out, color 0.35s ease-out, opacity 0.15s ease-out, transform 0.15s ease-out;
                transform: scale(1);
            }

            /* Ease position - smooth transition for top/right when visible */
            :host(._visible._ease-position) {
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, box-shadow 0.35s ease-out, color 0.35s ease-out, opacity 0.15s ease-out, transform 0.15s ease-out, top 0.15s ease-out, right 0.15s ease-out;
            }

            /* Wrapper for content */
            .wrapper {
                position: relative;
                flex: 1;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                min-width: ${DHGUI_MIN_WIDTH}px;
                max-width: min(960px, calc(100vw - 40px));
                transition: opacity 0.15s ease-out;
                opacity: 1;
                /* will-change: opacity; */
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

            :host(._resizing) .wrapper,
            :host(._dragging) .wrapper {
                opacity: 0.5;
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

            /* Remove outline from all interactive elements when focused */
            .controller input:focus,
            .controller button:focus,
            .controller select:focus {
                outline: none !important;
            }

            /* Black text selection */
            .dh-gui ::selection {
                background-color: #000000;
                color: #ebebeb;
            }

            .dh-gui ::-moz-selection {
                background-color: #000000;
                color: #ebebeb;
            }

            .title {
                padding: 10px 6px;
                background-color: rgba(17, 17, 17, 1);
                cursor: grab;
                font-weight: 600;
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
                padding-left: 24px;
                padding-right: 24px;
            }

            .theme-toggle {
                position: absolute;
                right: 12px;
                top: 50%;
                transform: translateY(-50%);
                width: 10px;
                height: 10px;
                border-radius: 50%;
                background-color: rgba(255, 255, 255, 0.3);
                cursor: pointer;
                transition: background-color 0.2s ease;
            }

            .theme-toggle::before {
                content: '';
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 28px;
                height: 28px;
                border-radius: 50%;
            }

            .theme-toggle:hover {
                background-color: rgba(255, 255, 255, 0.5);
            }

            .theme-toggle:active {
                background-color: rgba(255, 255, 255, 0.7);
            }

            .title:active {
                opacity: 0.8;
            }

            .triangle {
                position: absolute;
                top: 50%;
                left: 12px;
                width: 10px;
                height: 10px;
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

            .controller:hover {
                background-color: rgba(79, 79, 79, 0.3);
                transition: background-color 0.05s ease;
            }

            .controller._button {
                padding: 0;
            }

            .controller-name {
                flex: 0 0 45%;
                min-width: 100px;
                padding-right: 8px;
                font-size: 12px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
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

            .controller._select select {
                width: 100%;
                padding: 4px 6px;
                background-color: rgba(66, 66, 66, 0.8);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 6px;
                corner-shape: squircle;
                color: #ebebeb;
                font-size: 11px;
                font-family: inherit;
                outline: none;
                cursor: pointer;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            .controller._select select:focus {
                background-color: rgba(79, 79, 79, 0.8);
            }

            .controller._checkbox input[type="checkbox"] {
                width: 18px;
                height: 18px;
                cursor: pointer;
                accent-color: var(--accent-color);
                margin: 0;
                flex-shrink: 0;
            }

            .controller._checkbox .controller-widget {
                justify-content: flex-start;
                padding: 8px 0;
                margin: -8px 0;
                cursor: pointer;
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
                position: absolute;
                top: 50%;
                left: 12px;
                width: 10px;
                height: 10px;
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
                background: linear-gradient(to bottom, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.15) 50%, transparent 100%);
            }

            .scroll-mask._bottom {
                bottom: 0;
                background: linear-gradient(to top, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.15) 50%, transparent 100%);
            }

            /* Light theme */
            :host(._theme-light) {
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

            :host(._theme-light) .controller._select select {
                background-color: rgba(255, 255, 255, 0.9);
                border: 1px solid rgba(0, 0, 0, 0.3);
                color: #1a1a1a;
                transition: background-color 0.35s ease-out, border-color 0.35s ease-out, color 0.35s ease-out;
            }

            :host(._theme-light) .controller._select select:focus {
                background-color: rgba(255, 255, 255, 1);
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

            :host(._theme-light) .theme-toggle {
                background-color: rgba(0, 0, 0, 0.2);
            }

            :host(._theme-light) .theme-toggle:hover {
                background-color: rgba(0, 0, 0, 0.3);
            }

            :host(._theme-light) .theme-toggle:active {
                background-color: rgba(0, 0, 0, 0.4);
            }

            /* Compact layout for phones / narrow viewports */
            @media (max-width: 640px) {
                :host {
                    --controller-padding-vertical: 2px;
                    --controller-padding-horizontal: 8px;
                    --controller-padding: var(--controller-padding-vertical) var(--controller-padding-horizontal);
                    top: 8px;
                    right: 8px;
                    min-width: ${DHGUI_MIN_WIDTH}px;
                    max-width: calc(100vw - 16px);
                    max-height: calc(100dvh - 16px);
                    font-size: 10px;
                    border-radius: 8px;
                    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
                }

                .wrapper {
                    min-width: ${DHGUI_MIN_WIDTH}px;
                    max-width: calc(100vw - 16px);
                }

                .title {
                    padding: 6px 4px;
                    gap: 4px;
                }

                .title-text {
                    padding-left: 18px;
                    padding-right: 18px;
                }

                .triangle {
                    left: 8px;
                    width: 8px;
                    height: 8px;
                }

                .triangle:before {
                    border-left-width: 2.5px;
                    border-right-width: 2.5px;
                    border-top-width: 5px;
                }

                .theme-toggle {
                    right: 8px;
                    width: 8px;
                    height: 8px;
                }

                .theme-toggle::before {
                    width: 24px;
                    height: 24px;
                }

                .scroll-mask {
                    height: 28px;
                }

                .scroll-mask._top {
                    top: 28px;
                }

                .wrapper .children {
                    padding-bottom: 6px;
                }

                .controller-name {
                    flex: 0 0 42%;
                    min-width: 64px;
                    padding-right: 6px;
                    font-size: 10px;
                }

                .controller input[type="number"],
                .controller input[type="text"] {
                    padding: 3px 5px;
                    font-size: 10px;
                    border-radius: 4px;
                }

                .controller._color .color-display {
                    width: 24px;
                    height: 16px;
                    border-radius: 4px;
                }

                .controller._button .controller-widget {
                    padding: 2px 0;
                }

                .controller._button button {
                    padding: 5px 8px;
                    font-size: 10px;
                    border-radius: 4px;
                }

                .controller._select select {
                    padding: 3px 5px;
                    font-size: 10px;
                    border-radius: 4px;
                }

                .controller._checkbox input[type="checkbox"] {
                    width: 16px;
                    height: 16px;
                }

                .controller._checkbox .controller-widget {
                    padding: 6px 0;
                    margin: -6px 0;
                }

                .controller._int .controller-widget,
                .controller._float .controller-widget {
                    height: 16px;
                }

                .controller._int .slider-track,
                .controller._float .slider-track {
                    height: 16px;
                    border-radius: 4px;
                }

                .slider-fill {
                    border-radius: 4px;
                }

                .slider-value {
                    left: 4px;
                    font-size: 10px;
                }

                .slider-input {
                    height: 16px;
                    padding: 0 4px;
                    font-size: 10px;
                    border-radius: 4px;
                }

                .slider-input-button {
                    width: 16px;
                    height: 16px;
                    margin-left: 4px;
                    font-size: 10px;
                    border-radius: 4px;
                }

                .folder {
                    border-left-width: 1.5px;
                }

                .folder-title {
                    padding: 4px 8px;
                    padding-left: 22px;
                    font-size: 10px;
                }

                .folder-title .triangle {
                    left: 8px;
                    width: 8px;
                    height: 8px;
                }

                .folder-copy {
                    width: 16px;
                    height: 16px;
                    margin-left: 4px;
                    opacity: 0.4;
                }

                .folder-copy svg {
                    width: 12px;
                    height: 12px;
                }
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
            this.$themeToggle.title = 'Switch to dark theme';
        } else {
            this._theme = 'dark';
            this.$el.classList.remove('_theme-light');
            this.$themeToggle.title = 'Switch to light theme';
        }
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
            // Don't start panel drag from the theme toggle
            if (e.target === this.$themeToggle || this.$themeToggle.contains(e.target)) {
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
                startRight = window.innerWidth - rect.right;
            }
            startTop = parseFloat(this.$el.style.top) || rect.top;

            const { x: clientX, y: clientY } = getPointerClient(e);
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

            const { x: clientX, y: clientY } = getPointerClient(e);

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
                // Don't toggle folders if panel is closed
                if (!this._closed) {
                    // Toggle only first-level folders (not nested folders)
                    const hasOpenFirstLevelFolders = this.folders.some(folder => !folder._closed);
                    if (hasOpenFirstLevelFolders) {
                        // Close all first-level folders
                        this.folders.forEach(folder => folder.collapse());
                    } else {
                        // Open all first-level folders
                        this.folders.forEach(folder => folder.expand());
                    }
                }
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
            const { x: clientX } = getPointerClient(e);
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

            const { x: clientX } = getPointerClient(e);
            const deltaX = clientX - startX;

            const minWidth = DHGUI_MIN_WIDTH;
            const viewportWidth = window.innerWidth;
            const minMargin = this._isCompactViewport() ? 8 : 20;

            // Resizing from left: when dragging right (deltaX > 0), decrease width
            // When dragging left (deltaX < 0), increase width
            let newWidth = startWidth - deltaX;

            // Constrain width (min-width and max-width are set in CSS, but we also check here)
            // Max width is limited by CSS max-width (960px), viewport and current right position
            const rect = this.$el.getBoundingClientRect();
            const currentRight = parseFloat(this.$el.style.right) || (window.innerWidth - rect.right);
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

        // Update masks on resize
        const resizeObserver = new ResizeObserver(updateMasks);
        resizeObserver.observe(this.$children);

        // Initial update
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
            const { x: clientX, y: clientY } = getPointerClient(e);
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

            const { x: clientX, y: clientY } = getPointerClient(e);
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
            slideDown(this.$children, () => {
                this.constrainToViewport();
            });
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
            slideUp(this.$children);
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
            this.constrainToViewport();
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
        slideDown(this.$children, () => {
            this.constrainToViewport();
        });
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
        slideUp(this.$children);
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
     * Saves panel state to localStorage
     * @param {string} storageKey - Key to use in localStorage (default: 'DHGuiStorage')
     * @returns {boolean} - True if save was successful, false otherwise
     */
    saveLocal(storageKey = 'DHGuiStorage') {
        try {
            const json = this.exportJSON();
            localStorage.setItem(storageKey, JSON.stringify(json));
            return true;
        } catch (e) {
            console.error('Failed to save to localStorage:', e);
            return false;
        }
    }

    /**
     * Loads panel state from localStorage
     * @param {string} storageKey - Key to use in localStorage (default: 'DHGuiStorage')
     * @returns {boolean} - True if load was successful, false otherwise
     */
    loadLocal(storageKey = 'DHGuiStorage') {
        try {
            const data = localStorage.getItem(storageKey);
            if (data) {
                const json = JSON.parse(data);
                this.loadJSON(json);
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
                } else if (tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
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
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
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
                } else if (tryCreateColorController(parentFolder, target, key, value)) {
                    // Color: hex string, packed int, or { r, g, b[, a] }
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
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    } else {
                        const controller = parentFolder.float(key, value, min, max);
                        // Bind to object property
                        controller.onChange((newValue) => {
                            target[key] = newValue;
                        });
                    }
                } else if (typeof value === 'boolean') {
                    const controller = parentFolder.checkbox(key, value);
                    // Bind to object property
                    controller.onChange((newValue) => {
                        target[key] = newValue;
                    });
                } else if (typeof value === 'string') {
                    // Skip non-color strings (no string controller available)
                } else if (Array.isArray(value)) {
                    // Create select controller for arrays
                    const controller = parentFolder.select(key, value);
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

export default DHGui;
