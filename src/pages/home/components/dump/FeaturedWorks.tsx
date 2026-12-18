import { useRef } from 'react'
// import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

export function FeaturedWorks() {
  const ref = useRef<HTMLElement>(null)

  // useGSAP(
  //   () => {
  //     gsap.from('.featured-works__card', {
  //       opacity: 0,
  //       y: 60,
  //       duration: 1,
  //       ease: 'loader',
  //       stagger: 0.1,
  //       scrollTrigger: {
  //         trigger: ref.current,
  //         start: 'top 80%',
  //       },
  //     })
  //     ScrollTrigger.refresh()
  //   },
  //   { scope: ref },
  // )

  return (
    <section ref={ref} className="featured-works">
      <div className="relative">
        <p style={{
          fontSize:"24rem",
          backgroundImage:"url(/banner.jpg)",
          backgroundClip:"text",
          color:"transparent",
        }}>50</p> 

        <p>hi</p>
      </div> 
    </section>
  )
}
