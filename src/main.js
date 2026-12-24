import './style.css'
import 'lenis/dist/lenis.css'
import Lenis from 'lenis'
import Prism from 'prismjs'
import 'prismjs/components/prism-javascript'
import DHGui from './lib/DHGui.js'
import Settings from './demo/Settings.js'
import { createBouncingCirclesCanvas } from './demo/bouncingCanvas.js'

console.log(
  `%c© Michael Chistyakov%c\nhttps://michaelchistyakov.com\nDo whatever you want with this code — attribution appreciated`,
  'font-weight: bold; font-size: 12px;',
  'color: #ffcc00; font-size: 11px;',
)

Prism.highlightAll()

const lenis = new Lenis({
  autoRaf: true,
  smoothWheel: true,
})

const gui = new DHGui('DHGui', document.body, { width: 300 })
gui.show()

const controllers = gui.folder('Controllers')
controllers.int('Count', 5, 0, 10)
controllers.float('Intensity', 0.75, 0, 1).markAs(DHGui.NEW)
controllers.color('Accent', '#2563eb').markAs(DHGui.EXPERIMENTAL)
controllers.checkbox('Enabled', true).markAs(DHGui.ESSENTIAL)
controllers.select('Mode', ['Normal', 'Debug', 'Profile'], 'Normal')
controllers.pose2d('Aim', { x: 0.35, y: 0.65 })
controllers.pose3d('Orientation', { x: 0.2, y: 0.3, z: 0, w: 0.9 })
controllers.angle('Heading', Math.PI * 0.25)
controllers.joystick('Stick', { x: 0.55, y: 0.25 })
controllers.bezier('Ease', { x1: 0.42, y1: 0, x2: 0.58, y2: 1 })
controllers.range('Range', { min: 0.2, max: 0.75 }, 0, 1)
controllers.gradient('Gradient', [
  { offset: 0, color: '#0f172a' },
  { offset: 0.5, color: '#2563eb' },
  { offset: 1, color: '#f8fafc' },
])
controllers.text('Read-only text sample')
controllers.button('Click me', () => console.log('Controllers: clicked'))
controllers.float('Locked demo', 0.5, 0, 1).markAs(DHGui.DANGEROUS).lock()
controllers.open()

gui.connect(Settings, 4)

const media = gui.folder('Media')
media.image('./assets/images/sample.png')
media.canvas(createBouncingCirclesCanvas(280, 160))

const actions = gui.folder('Actions')
actions.button('Reset all', () => gui.reset())
actions.button('Export JSON', () => console.log(gui.exportJSON()))

// Styles are applied and the UI is built — reveal the page with a quick fade
document.documentElement.classList.remove('_loading')
