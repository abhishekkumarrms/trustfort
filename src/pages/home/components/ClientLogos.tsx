import type { LogoStripContent } from '@/cms/types'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Partners } from './Partners'

/** The homepage's client logo strip. */
export function ClientLogos({ content }: { content: LogoStripContent }) {
  const mobile = useMediaQuery('(max-width: 768px)')
  if (!(mobile ? content.show_mobile : content.show_desktop)) return null
  return (
    <Partners
      partners={content.logos}
      heading={content.heading}
      showHeading={content.show_heading}
      direction={content.direction}
      speed={content.speed}
      gap={content.gap}
      logoHeight={content.logo_height}
      pauseOnHover={content.pause_on_hover}
      infinite={content.infinite}
    />
  )
}
