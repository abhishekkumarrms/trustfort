import { useEffect, useRef } from 'react'

type Vec = [number, number, number]
type Edge = [number, number, number, number, number, number]

/* ---------- Scene: a stage rig (four truss towers, a roof frame, an LED wall and a floor), built once ---------- */

const rig: Edge[] = []
const grid: Edge[] = []

const add = (list: Edge[], a: Vec, b: Vec) => list.push([a[0], a[1], a[2], b[0], b[1], b[2]])

/** A square lattice truss along one axis: four chords, square rungs and zig-zag diagonals on two faces. */
function truss(axis: 0 | 1 | 2, t0: number, t1: number, c: Vec, h = 0.09, step = 0.22) {
  const i = (axis + 1) % 3
  const j = (axis + 2) % 3
  const corners: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]]
  const pt = (t: number, q: number): Vec => {
    const p: Vec = [0, 0, 0]
    p[axis] = t
    p[i] = c[i] + corners[q][0]
    p[j] = c[j] + corners[q][1]
    return p
  }
  for (let q = 0; q < 4; q++) add(rig, pt(t0, q), pt(t1, q))
  const n = Math.max(1, Math.round((t1 - t0) / step))
  const dt = (t1 - t0) / n
  for (let k = 0; k <= n; k++) {
    const t = t0 + k * dt
    for (let q = 0; q < 4; q++) add(rig, pt(t, q), pt(t, (q + 1) % 4))
    if (k < n) {
      const t2 = t + dt
      if (k % 2 === 0) {
        add(rig, pt(t, 0), pt(t2, 1))
        add(rig, pt(t, 3), pt(t2, 2))
      } else {
        add(rig, pt(t, 1), pt(t2, 0))
        add(rig, pt(t, 2), pt(t2, 3))
      }
    }
  }
}

const X = 1.7
const Z = 0.85
const TOP = 2.6
for (const x of [-X, X]) for (const z of [-Z, Z]) truss(1, 0, TOP, [x, 0, z])
for (const z of [-Z, Z]) truss(0, -X, X, [0, TOP, z])
for (const x of [-X, X]) truss(2, -Z, Z, [x, TOP, 0])

// LED wall behind the stage: a fine grid between the back towers
for (let y = 0.5; y <= 2.3 + 1e-6; y += 0.3) add(grid, [-X + 0.1, y, -Z], [X - 0.1, y, -Z])
for (let x = -X + 0.1; x <= X - 0.1 + 1e-6; x += 0.3) add(grid, [x, 0.5, -Z], [x, 2.3, -Z])

// stage deck: a slab with a grid floor
const FX = 2.5
const FZ = 1.7
const edgeLoop = (y: number) => {
  add(rig, [-FX, y, -FZ], [FX, y, -FZ])
  add(rig, [FX, y, -FZ], [FX, y, FZ])
  add(rig, [FX, y, FZ], [-FX, y, FZ])
  add(rig, [-FX, y, FZ], [-FX, y, -FZ])
}
edgeLoop(0)
edgeLoop(-0.14)
for (const [x, z] of [[-FX, -FZ], [FX, -FZ], [FX, FZ], [-FX, FZ]] as [number, number][]) add(rig, [x, 0, z], [x, -0.14, z])
for (let x = -FX + 0.5; x < FX - 1e-6; x += 0.5) add(grid, [x, 0, -FZ], [x, 0, FZ])
for (let z = -FZ + 0.5; z < FZ - 1e-6; z += 0.5) add(grid, [-FX, 0, z], [FX, 0, z])

const LAMPS: Vec[] = [[-1, TOP - 0.1, Z], [0, TOP - 0.1, Z], [1, TOP - 0.1, Z]]

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const midY = (e: Edge) => (e[1] + e[4]) / 2

interface StageRigProps {
  /** true while it should run: the scene builds itself; false stops all work */
  active: boolean
  className?: string
  /** seconds after becoming active before the build starts (default 0.55) */
  startDelay?: number
  /** where the cursor is tracked: its own parent (default) or the whole window */
  pointer?: 'parent' | 'window'
  /** also turn the rig as the page scrolls (for use in a page, not in a fixed overlay) */
  scrollLinked?: boolean
  /** scale of the whole scene (default 1) */
  zoom?: number
  /** vertical position of the scene's centre as a fraction of the canvas height (default 0.58) */
  originY?: number
  /** how much the camera moves: sway, cursor lean, scroll turn and beam speed (1 = full, default) */
  motion?: number
  /** resting camera angle in radians (default 0.5; 0 looks straight on) */
  angle?: number
}

/**
 * A live wireframe stage rig on a canvas: it builds upward, a red scan line travels over the steel, light
 * beams sweep the deck, and it turns slowly, leans toward the cursor and (optionally) turns with the scroll.
 * Runs only while `active` and on screen; renders a single static frame for reduced motion.
 */
export function StageRig({ active, className, startDelay = 0.55, pointer: pointerScope = 'parent', scrollLinked = false, zoom = 1, originY = 0.58, motion = 1, angle = 0.5 }: StageRigProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !active) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const stage: HTMLElement | Window = pointerScope === 'window' ? window : (canvas.parentElement ?? canvas)
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let visible = true
    let start = 0
    let yaw = 0.5
    let pitch = 0.32
    const pointer = { x: 0, y: 0 }
    const smooth = { x: 0, y: 0 }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (reduced) frame(performance.now())
    }

    const onMove = (e: Event) => {
      const { clientX, clientY } = e as PointerEvent
      const r = stage instanceof Window ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : stage.getBoundingClientRect()
      pointer.x = clamp((clientX - r.left) / r.width - 0.5, -0.5, 0.5)
      pointer.y = clamp((clientY - r.top) / r.height - 0.5, -0.5, 0.5)
    }

    const frame = (now: number) => {
      if (!start) start = now
      const t = (now - start) / 1000
      // builds from the deck up, after the menu panel has opened
      const build = reduced ? 1 : clamp((t - startDelay) / 2.4, 0, 1)
      const eased = 1 - Math.pow(1 - build, 3)
      const reveal = -0.3 + eased * 3.4
      const scanY = ((t * 0.55) % 1.6) * 3.4 - 0.4

      smooth.x += (pointer.x - smooth.x) * 0.05
      smooth.y += (pointer.y - smooth.y) * 0.05
      const scrolled = scrollLinked && !reduced ? clamp(window.scrollY / window.innerHeight, 0, 2) : 0
      yaw = (reduced ? angle : angle + Math.sin(t * 0.22) * 0.38 * motion) + (smooth.x * 0.9 + scrolled * 0.9) * motion
      pitch = 0.3 + (smooth.y * 0.25 + scrolled * 0.1) * motion

      const cy0 = Math.cos(yaw)
      const sy0 = Math.sin(yaw)
      const cp = Math.cos(pitch)
      const sp = Math.sin(pitch)
      const D = 8.5
      const unit = Math.min(w * 0.16, h * 0.235) * zoom
      const f = unit * D
      const ox = w / 2
      const oy = h * originY

      const project = (x: number, y: number, z: number): [number, number] => {
        const rx = x * cy0 + z * sy0
        const rz = -x * sy0 + z * cy0
        const ry = (y - 1.1) * cp - rz * sp
        const rz2 = (y - 1.1) * sp + rz * cp
        const s = f / (D + rz2)
        return [ox + rx * s, oy - ry * s]
      }

      ctx.clearRect(0, 0, w, h)

      // light beams from the front roof truss, sweeping the deck
      ctx.globalCompositeOperation = 'lighter'
      LAMPS.forEach((lamp, i) => {
        const bt = reduced ? i * 2 : t * (0.45 + 0.55 * motion)
        const tx = Math.sin(bt * 0.9 + i * 2.1) * 1.7
        const tz = Math.cos(bt * 0.7 + i * 1.3) * 0.9
        const life = clamp((reveal - lamp[1] + 0.2) / 0.5, 0, 1)
        if (life <= 0) return
        const [lx, ly] = project(lamp[0], lamp[1], lamp[2])
        const a = project(tx - 0.28, 0, tz)
        const b = project(tx + 0.28, 0, tz)
        const g = ctx.createLinearGradient(lx, ly, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        g.addColorStop(0, `rgba(224, 30, 55, ${0.5 * life})`)
        g.addColorStop(1, `rgba(224, 30, 55, ${0.04 * life})`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(lx, ly)
        ctx.lineTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
        ctx.closePath()
        ctx.fill()
        // the pool of light on the deck
        ctx.fillStyle = `rgba(255, 90, 110, ${0.35 * life})`
        ctx.beginPath()
        for (let k = 0; k < 20; k++) {
          const ang = (k / 20) * Math.PI * 2
          const [px, py] = project(tx + Math.cos(ang) * 0.3, 0, tz + Math.sin(ang) * 0.3)
          if (k === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fill()
      })
      ctx.globalCompositeOperation = 'source-over'

      // faint grids (LED wall, deck)
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)'
      ctx.beginPath()
      for (const e of grid) {
        if (midY(e) > reveal) continue
        const [x0, y0] = project(e[0], e[1], e[2])
        const [x1, y1] = project(e[3], e[4], e[5])
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
      }
      ctx.stroke()

      // the steel: white wireframe, with a red band where the scan line passes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)'
      ctx.beginPath()
      const hot: [number, number, number, number][] = []
      for (const e of rig) {
        const my = midY(e)
        if (my > reveal) continue
        const [x0, y0] = project(e[0], e[1], e[2])
        const [x1, y1] = project(e[3], e[4], e[5])
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        if (!reduced && Math.abs(my - scanY) < 0.14) hot.push([x0, y0, x1, y1])
      }
      ctx.stroke()
      if (hot.length) {
        ctx.strokeStyle = 'rgba(224, 30, 55, 1)'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        for (const [x0, y0, x1, y1] of hot) {
          ctx.moveTo(x0, y0)
          ctx.lineTo(x1, y1)
        }
        ctx.stroke()
      }

      // while it builds, a bright leading edge climbs the rig
      if (build < 1) {
        const [lx0, ly0] = project(-FX, reveal, FZ)
        const [lx1, ly1] = project(FX, reveal, FZ)
        ctx.strokeStyle = 'rgba(224, 30, 55, 0.9)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(lx0, ly0)
        ctx.lineTo(lx1, ly1)
        ctx.stroke()
      }

      if (reduced) return
      // off screen: stop drawing until it scrolls back into view
      raf = visible ? requestAnimationFrame(frame) : 0
    }

    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !raf && !reduced) raf = requestAnimationFrame(frame)
    })
    io.observe(canvas)
    resize()
    if (!reduced) {
      stage.addEventListener('pointermove', onMove)
      raf = requestAnimationFrame(frame)
    }

    return () => {
      cancelAnimationFrame(raf)
      raf = 0
      ro.disconnect()
      io.disconnect()
      stage.removeEventListener('pointermove', onMove)
      ctx.clearRect(0, 0, w, h)
    }
  }, [active, startDelay, pointerScope, scrollLinked, zoom, originY, motion, angle])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
