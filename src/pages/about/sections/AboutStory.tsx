import Style from './About.module.css'

export function AboutStory() {
  return (
    <section className={Style.story} aria-labelledby="about-story-title" data-section="story">
      <div className={Style.story_year} data-reveal="title">
        <span className={Style.story_since}>Since</span>
        <span className={Style.story_number}>2016</span>
      </div>

      <h2 id="about-story-title" className={Style.story_title} data-reveal="title">
        One team. One plan.
        <br />
        Clear ownership.
      </h2>

      <div className={Style.story_body} data-reveal="rise">
        <p>
          Our work spans conferences, exhibitions, public programmes, live entertainment, fashion, product launches,
          BTL activations and multi-location rollouts, as well as packaging, merchandise, promotional products,
          signage, printing, fabrication and content production.
        </p>
        <p>
          Our approach is practical and end to end. We understand the objective, shape the experience or physical
          brand requirement, develop the creative and production plan, fabricate or source each element, coordinate
          technology and people, and manage delivery on the ground.
        </p>
        <p>
          From senior government forums and large corporate conferences to cultural festivals, pavilions,
          promotional kits and rapid brand activations, TrustFort is built for projects where detail matters and
          execution cannot be left to chance.
        </p>
      </div>

      <div className={Style.story_cards}>
        <article className={Style.story_card} data-reveal="rise">
          <h3 className={Style.story_card_title}>Mission</h3>
          <p className={Style.story_card_text}>
            Turn business objectives into well-designed, well-run experiences people remember.
          </p>
        </article>
        <article className={`${Style.story_card} ${Style.story_card_vision}`} data-reveal="rise">
          <h3 className={Style.story_card_title}>Vision</h3>
          <p className={Style.story_card_text}>
            Be the execution partner clients choose for complex and high-stakes experiences across India.
          </p>
        </article>
      </div>
    </section>
  )
}
