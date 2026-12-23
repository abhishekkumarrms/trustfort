/**
 * The hero video's look, shared by the website and the admin preview.
 * Keep src/cms/hero-look.ts and admin/src/lib/hero-look.ts identical; a test compares them.
 */
export interface HeroLook {
  preset: string
  brightness: number
  contrast: number
  saturation: number
  temperature: number
  exposure: number
  overlay: number
}

type Values = Omit<HeroLook, 'preset'>

const base: Values = { brightness: 100, contrast: 100, saturation: 100, temperature: 0, exposure: 0, overlay: 100 }

/** Choosing a preset fills in these values. They can be adjusted afterwards. */
export const LOOK_PRESETS: Record<string, Values> = {
  original: base,
  cinematic: { ...base, brightness: 94, contrast: 114, saturation: 88, temperature: 10, overlay: 110 },
  'warm-film': { ...base, brightness: 102, contrast: 96, saturation: 92, temperature: 42 },
  'cool-editorial': { ...base, contrast: 106, saturation: 82, temperature: -36 },
  'deep-contrast': { ...base, brightness: 92, contrast: 132, saturation: 106, overlay: 90 },
  'soft-desaturated': { ...base, brightness: 104, contrast: 92, saturation: 55 },
  monochrome: { ...base, contrast: 110, saturation: 0 },
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** CSS filter for the video and its fallback image. Empty when nothing changes. */
export function lookFilter(look: HeroLook): string {
  const brightness = round((look.brightness / 100) * 2 ** look.exposure)
  const parts: string[] = []
  if (brightness !== 1) parts.push(`brightness(${brightness})`)
  if (look.contrast !== 100) parts.push(`contrast(${round(look.contrast / 100)})`)
  if (look.saturation !== 100) parts.push(`saturate(${round(look.saturation / 100)})`)
  return parts.join(' ')
}

/** Colour laid over the footage with `mix-blend-mode: soft-light`. Null when neutral. */
export function lookTint(look: HeroLook): string | null {
  if (!look.temperature || look.saturation === 0) return null
  const strength = round((Math.abs(look.temperature) / 100) * 0.75)
  return look.temperature > 0 ? `rgba(255, 138, 30, ${strength})` : `rgba(30, 120, 255, ${strength})`
}

/** Strength of the dark layer behind the text. 100 is the original design. */
export const overlayOpacity = (look: HeroLook) => round(look.overlay / 100)
