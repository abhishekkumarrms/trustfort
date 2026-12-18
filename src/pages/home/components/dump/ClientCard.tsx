import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Client } from '@/data/clients'
import cardVertexShader from './shaders/cardVertex.glsl?raw'
import cardFragmentShader from './shaders/cardFragment.glsl?raw'

/** Texture resolution. Matches the 3:2 card size so the text stays crisp. */
const TEXTURE_WIDTH = 1080
const TEXTURE_HEIGHT = 720

const ACCENT = '#c8ff3d'
const FONT = "system-ui, 'Segoe UI', Roboto, sans-serif"

/** Uniform objects shared by every card (created once, updated by the scene). */
export interface SharedCardUniforms {
  uScrollSpeed: { value: number }
  uCurveStrength: { value: number }
  uCurveFrequency: { value: number }
  uCurveDir: { value: THREE.Vector2 }
  uCurvePerp: { value: THREE.Vector2 }
}

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r)
  } else {
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }
}

/** Sets font + tracking, shrinking the font until the text fits maxWidth. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  startSize: number,
  minSize: number,
  maxWidth: number,
  tracking: number,
): number {
  const apply = (size: number) => {
    ctx.font = `${weight} ${size}px ${FONT}`
    const ext = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
    if ('letterSpacing' in ext) ext.letterSpacing = `${tracking * size}px`
  }

  let size = startSize
  apply(size)
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2
    apply(size)
  }
  return size
}

/** Paints a card: dark background, accent tick, logo (when provided), name + short text. */
function drawCard(canvas: HTMLCanvasElement, client: Client, logo: HTMLImageElement | null) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  const centerX = w / 2

  ctx.clearRect(0, 0, w, h)

  // Background
  ctx.fillStyle = '#111111'
  roundedPath(ctx, 0, 0, w, h, 44)
  ctx.fill()

  // Subtle sheen from the top
  const sheen = ctx.createLinearGradient(0, 0, 0, h)
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)')
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  roundedPath(ctx, 0, 0, w, h, 44)
  ctx.fill()

  // Border
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 4
  roundedPath(ctx, 2, 2, w - 4, h - 4, 42)
  ctx.stroke()

  // Accent tick
  ctx.fillStyle = ACCENT
  roundedPath(ctx, 56, 52, 64, 10, 5)
  ctx.fill()

  const hasLogo = Boolean(logo && logo.naturalWidth > 0)
  const name = client.name.toUpperCase()
  const tagline = client.tagline ?? ''

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Logo, contained in the upper area
  if (hasLogo && logo) {
    const maxW = w * 0.44
    const maxH = h * 0.26
    const scale = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight)
    const dw = logo.naturalWidth * scale
    const dh = logo.naturalHeight * scale
    ctx.drawImage(logo, centerX - dw / 2, h * 0.32 - dh / 2, dw, dh)
  }

  // Name
  const nameY = hasLogo ? h * 0.61 : h * 0.48
  ctx.fillStyle = '#ffffff'
  fitFont(
    ctx,
    name,
    600,
    Math.round(h * (hasLogo ? 0.07 : 0.1)),
    Math.round(h * 0.045),
    w * 0.82,
    0.06,
  )
  ctx.fillText(name, centerX, nameY)

  // Short text
  if (tagline) {
    const taglineY = hasLogo ? h * 0.74 : h * 0.62
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    fitFont(ctx, tagline, 400, Math.round(h * 0.042), Math.round(h * 0.03), w * 0.76, 0)
    ctx.fillText(tagline, centerX, taglineY)
  }
}

interface ClientCardProps {
  client: Client
  width: number
  height: number
  geometry: THREE.BufferGeometry
  sharedUniforms: SharedCardUniforms
}

export function ClientCard({ client, width, height, geometry, sharedUniforms }: ClientCardProps) {
  const canvas = useMemo(() => {
    const el = document.createElement('canvas')
    el.width = TEXTURE_WIDTH
    el.height = TEXTURE_HEIGHT
    drawCard(el, client, null)
    return el
  }, [client])

  const texture = useMemo(() => new THREE.CanvasTexture(canvas), [canvas])

  // Redraw the card once the logo has loaded (keeps the name-only card meanwhile).
  useEffect(() => {
    const src = client.logo
    if (!src) return

    let cancelled = false
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      if (cancelled) return
      drawCard(canvas, client, image)
      texture.needsUpdate = true
    }
    image.src = src

    return () => {
      cancelled = true
    }
  }, [canvas, client, texture])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTexture: { value: texture },
          uPlaneSizes: { value: new THREE.Vector2(width, height) },
          uImageSizes: { value: new THREE.Vector2(TEXTURE_WIDTH, TEXTURE_HEIGHT) },
          ...sharedUniforms,
        },
        vertexShader: cardVertexShader,
        fragmentShader: cardFragmentShader,
      }),
    [texture, width, height, sharedUniforms],
  )

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => texture.dispose(), [texture])

  return <mesh geometry={geometry} material={material} scale={[width, height, 1]} />
}
