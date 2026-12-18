import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type Lenis from 'lenis'
import { ScrollTrigger, useGSAP } from '@/lib/gsap'
import { useLenis } from '@/providers/SmoothScrollContext'
import { clients, type Client } from '@/data/clients'
import { ClientCard, type SharedCardUniforms } from './ClientCard'
import './MarqueeCarousel.css'

/** Slight tilt of both rows (degrees, right end rises). */
const TILT_DEGREES = 2.5
/** Card size as width / height. */
const CARD_ASPECT = 3 / 2
/** Horizontal gap between cards as a fraction of the card width — keep tight. */
const CARD_SPACING = 1.05
/** How far past the screen edge the strip continues before wrapping. */
const WRAP_MARGIN = 1.6
/** Always keep at least this many cards per row (repeats the list if needed). */
const MIN_CARDS = 6
/** How far the rows travel over the whole section scrub (in full loops). */
const TRAVEL_LOOPS = 1
/** Scrub follow speed — higher sticks tighter to the scroll position. */
const SMOOTHING = 8
/** Scroll velocity → uScrollSpeed (card stretch while scrolling fast). */
const SCROLL_STRETCH = 0.0035
const MAX_STRETCH = 0.09
/** One soft wave crest pattern per loop / wave height as a fraction of the viewport. */
const WAVES_PER_LOOP = 1
const WAVE_HEIGHT = 0.04
/** Vertical gap between the two rows as a fraction of the viewport height. */
const ROW_GAP = 0.05
/** Shifts the whole band down as a fraction of the viewport height (room for the title). */
const BAND_DROP = 0.035

function mod(n: number, m: number) {
  return ((n % m) + m) % m
}

interface CarouselSceneProps {
  clients: Client[]
  progressRef: { current: number }
  lenis: Lenis | null
}

function CarouselScene({ clients, progressRef, lenis }: CarouselSceneProps) {
  const viewport = useThree((state) => state.viewport)

  /** Two parallel rows, very slightly tilted, centered on the canvas. */
  const layout = useMemo(() => {
    const width = viewport.width
    const height = viewport.height
    const angle = (TILT_DEGREES * Math.PI) / 180
    const dir = new THREE.Vector2(Math.cos(angle), Math.sin(angle))
    const perp = new THREE.Vector2(-dir.y, dir.x)

    const cardWidth = Math.max(1.8, width * 0.26)
    const cardHeight = cardWidth / CARD_ASPECT
    const spacing = cardWidth * CARD_SPACING
    const margin = cardWidth * WRAP_MARGIN
    // Enough cards that the row spans the screen plus both wrap margins.
    const minCards = Math.ceil((width + margin * 2) / spacing)
    const count = Math.max(MIN_CARDS, clients.length, minCards)
    const loopLength = spacing * count
    const rowOffset = (cardHeight + height * ROW_GAP) / 2

    return {
      angle,
      dir,
      perp,
      cardWidth,
      cardHeight,
      spacing,
      count,
      loopLength,
      rowOffset,
      bandY: height * BAND_DROP,
      waveFrequency: (Math.PI * 2 * WAVES_PER_LOOP) / loopLength,
      waveStrength: height * WAVE_HEIGHT,
    }
  }, [viewport.width, viewport.height, clients.length])

  const items = useMemo(() => {
    if (clients.length === 0) return []
    return Array.from({ length: layout.count }, (_, i) => clients[i % clients.length])
  }, [clients, layout.count])

  // Wave uniforms are shared by both rows so they ripple as one field.
  const waveUniforms = useMemo<Omit<SharedCardUniforms, 'uScrollSpeed'>>(
    () => ({
      uCurveStrength: { value: layout.waveStrength },
      uCurveFrequency: { value: layout.waveFrequency },
      uCurveDir: { value: new THREE.Vector2(layout.dir.x, layout.dir.y) },
      uCurvePerp: { value: new THREE.Vector2(layout.perp.x, layout.perp.y) },
    }),
    // Created once — kept in sync with the layout in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // Each row gets its own stretch uniform (rows travel in opposite directions)
  // but references the same wave uniforms.
  const topUniforms = useMemo<SharedCardUniforms>(
    () => ({ ...waveUniforms, uScrollSpeed: { value: 0 } }),
    [waveUniforms],
  )
  const bottomUniforms = useMemo<SharedCardUniforms>(
    () => ({ ...waveUniforms, uScrollSpeed: { value: 0 } }),
    [waveUniforms],
  )

  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, 24, 16), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  useEffect(() => {
    waveUniforms.uCurveDir.value.set(layout.dir.x, layout.dir.y)
    waveUniforms.uCurvePerp.value.set(layout.perp.x, layout.perp.y)
    waveUniforms.uCurveFrequency.value = layout.waveFrequency
    waveUniforms.uCurveStrength.value = layout.waveStrength
  }, [layout, waveUniforms])

  const topRefs = useRef<Array<THREE.Group | null>>([])
  const bottomRefs = useRef<Array<THREE.Group | null>>([])
  const progressSmooth = useRef(0)

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1)

    // Scroll scrub: follow the ScrollTrigger progress with a smooth lerp.
    progressSmooth.current +=
      (progressRef.current - progressSmooth.current) * (1 - Math.exp(-delta * SMOOTHING))
    const travel = progressSmooth.current * layout.loopLength * TRAVEL_LOOPS
    const loop = layout.loopLength

    // Top row rides the strip left → right, bottom row right → left
    // (bottom row offset by half a card so both rows never line up).
    for (let i = 0; i < items.length; i++) {
      const top = topRefs.current[i]
      if (top) top.position.x = mod(i * layout.spacing + travel, loop) - loop / 2
      const bottom = bottomRefs.current[i]
      if (bottom) {
        bottom.position.x =
          mod(i * layout.spacing - travel + layout.spacing * 0.5, loop) - loop / 2
      }
    }

    // Stretch the cards with the scroll velocity (sign flips per row direction).
    const velocity = lenis ? lenis.velocity : 0
    const stretch = THREE.MathUtils.clamp(
      velocity * SCROLL_STRETCH,
      -MAX_STRETCH,
      MAX_STRETCH,
    )
    const k = 1 - Math.exp(-delta * 10)
    topUniforms.uScrollSpeed.value += (stretch - topUniforms.uScrollSpeed.value) * k
    bottomUniforms.uScrollSpeed.value += (-stretch - bottomUniforms.uScrollSpeed.value) * k
  })

  return (
    <>
      <group position={[0, layout.bandY + layout.rowOffset, 0]} rotation={[0, 0, layout.angle]}>
        {items.map((client, index) => (
          <group
            key={`top-${index}`}
            ref={(el) => {
              topRefs.current[index] = el
            }}
          >
            <ClientCard
              client={client}
              width={layout.cardWidth}
              height={layout.cardHeight}
              geometry={geometry}
              sharedUniforms={topUniforms}
            />
          </group>
        ))}
      </group>

      <group position={[0, layout.bandY - layout.rowOffset, 0]} rotation={[0, 0, layout.angle]}>
        {items.map((client, index) => (
          <group
            key={`bottom-${index}`}
            ref={(el) => {
              bottomRefs.current[index] = el
            }}
          >
            <ClientCard
              client={client}
              width={layout.cardWidth}
              height={layout.cardHeight}
              geometry={geometry}
              sharedUniforms={bottomUniforms}
            />
          </group>
        ))}
      </group>
    </>
  )
}

export function MarqueeCarousel() {
  const sectionRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef(0)
  const lenis = useLenis()

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          progressRef.current = self.progress
        },
      })
    },
    { scope: sectionRef },
  )

  return (
    <div className="marquee-carousel" ref={sectionRef}>
      <div className="marquee-carousel__viewport">
        <div className="marquee-carousel__canvas">
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [10, 0, 10], fov: 45, near: 0.1, far: 60 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <CarouselScene clients={clients} progressRef={progressRef} lenis={lenis} />
          </Canvas>
        </div>
        <h2 className="marquee-carousel__title">Our Clients</h2>
      </div>
    </div>
  )
}
