import type { AboutSections } from '@/cms/types'
import { Lines, paragraphs } from '@/cms/ui'
import Style from './About.module.css'

export function AboutStory({ content }: { content: AboutSections['story'] }) {
  return (
    <section className={Style.story} aria-labelledby="about-story-title" data-section="story">
      <div className={Style.story_year} data-reveal="title">
        <span className={Style.story_since}>{content.since_label}</span>
        <span className={Style.story_number}>{content.year}</span>
      </div>

      <h2 id="about-story-title" className={Style.story_title} data-reveal="title">
        <Lines text={content.heading} />
      </h2>

      <div className={Style.story_body} data-reveal="rise">
        {paragraphs(content.text).map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <div className={Style.story_cards}>
        {content.mission && (
          <article className={Style.story_card} data-reveal="rise">
            <h3 className={Style.story_card_title}>Mission</h3>
            <p className={Style.story_card_text}>{content.mission}</p>
          </article>
        )}
        {content.vision && (
          <article className={`${Style.story_card} ${Style.story_card_vision}`} data-reveal="rise">
            <h3 className={Style.story_card_title}>Vision</h3>
            <p className={Style.story_card_text}>{content.vision}</p>
          </article>
        )}
      </div>
    </section>
  )
}
