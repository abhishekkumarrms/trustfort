import { useRef } from 'react'
import banner from '@/assets/hero/banner.jpg'
// import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import './Experience.css'

const stats = [
  { value: '50', label: 'Events Delivered' },
  { value: '78', label: 'Brands & Institutions' },
  { value: '36', label: 'Clients Reached' },
  { value: '10', label: 'Years Experience' },
]

export function Experience() {
  const ref = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)

  // useGSAP(
  //   () => {
  //     const track = trackRef.current
  //     if (!track) return

  //     const getDistance = () => track.scrollWidth - window.innerWidth

  //     gsap.to(track, {
  //       x: () => -getDistance(),
  //       ease: 'none',
  //       scrollTrigger: {
  //         trigger: ref.current,
  //         start: 'top top',
  //         end: () => `+=${getDistance()}`,
  //         scrub: 1,
  //         pin: true,
  //         anticipatePin: 1,
  //         invalidateOnRefresh: true,
  //       },
  //     })

  //     ScrollTrigger.refresh()
  //   },
  //   { scope: ref },
  // )

  return (
    <section ref={ref} className="experience">
      <div className="experience__stage">
        <div ref={trackRef} className="experience__track">
          {stats.map((stat) => (
            <div key={stat.label} className="experience__container">
              <p className="experience__text" style={{ backgroundImage: `url(${banner})` }}>
                {stat.value}
                <span className="experience__plus">+</span>
              </p>
              <div className="experience__desc">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
