import { stagePerformer } from '@/assets/figma'
import Style from './About.module.css'

export function AboutHero() {
  return (
    <section className={Style.hero} aria-label="TrustFort" data-section="hero">
      <div className={Style.hero_photo} data-reveal="hero">
        <img src={stagePerformer} alt="A performer on stage under purple show lighting" fetchPriority="high" />
      </div>
      <div className={Style.hero_shade} aria-hidden="true" />
    </section>
  )
}
