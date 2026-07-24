/**
 * Creates a canvas with colorful circles bouncing off the walls.
 * @param {number} width
 * @param {number} height
 * @param {number} [count=14]
 * @returns {HTMLCanvasElement}
 */
export function createBouncingCirclesCanvas(width, height, count = 14) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  const circles = Array.from({ length: count }, () => {
    const speed = 1.2 + Math.random() * 2.8
    const angle = Math.random() * Math.PI * 2
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: 5 + Math.random() * 9,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: `hsl(${Math.random() * 360}, 72%, 52%)`,
    }
  })

  function tick() {
    ctx.clearRect(0, 0, width, height)

    for (const circle of circles) {
      circle.x += circle.vx
      circle.y += circle.vy

      if (circle.x - circle.r < 0) {
        circle.x = circle.r
        circle.vx *= -1
      } else if (circle.x + circle.r > width) {
        circle.x = width - circle.r
        circle.vx *= -1
      }

      if (circle.y - circle.r < 0) {
        circle.y = circle.r
        circle.vy *= -1
      } else if (circle.y + circle.r > height) {
        circle.y = height - circle.r
        circle.vy *= -1
      }

      ctx.beginPath()
      ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2)
      ctx.fillStyle = circle.color
      ctx.fill()
    }

    requestAnimationFrame(tick)
  }

  tick()
  return canvas
}
