import { useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import logo from '@/assets/react.svg'
import './Experience2.css'

export function Experience2() {
  const ref = useRef<HTMLElement>(null)
  const cubeRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const SCROLL_START = 'top 85%'
  const SCROLL_END = 'bottom 15%'
  const SCRUB_SPEED = 1

  useGSAP(
    () => {
      const cube = cubeRef.current
      const wrapper = wrapperRef.current
      if (!cube || !wrapper) return

      gsap.to(cube, {
        y: -20,
        duration: 2,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      })

      gsap.set(cube, { rotationX: 0, rotationY: 0 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: SCROLL_START,
          end: SCROLL_END,
          scrub: SCRUB_SPEED,
        },
      })

      tl.fromTo(wrapper, { x: '-25vw' }, { x: '25vw', ease: 'none' }, 0)
      tl.to(cube, { rotationY: 180, ease: 'none' }, 0.25)
      tl.to(cube, { rotationX: -90, rotationY: 180, ease: 'none' }, 0.5)
      tl.to(cube, { rotationX: -90, rotationY: 360, ease: 'none' }, 0.75)
      tl.to(cube, { rotationX: 0, rotationY: 360, ease: 'none' }, 1)

      ScrollTrigger.refresh()
    },
    { scope: ref },
  )

  return (
    <section ref={ref} className="experience2">
      <div ref={wrapperRef} className="experience2__wrapper">
        <div className="experience2__container">
          <div ref={cubeRef} className="experience2__cube">
            <div className="experience2__face experience2__face--front">
              <img src={logo} alt="Logo" className="experience2__logo" />
            </div>
            <div className="experience2__face experience2__face--back">
              <img src={logo} alt="Logo" className="experience2__logo" />
            </div>
            <div className="experience2__face experience2__face--right">
              <p className="experience2__plus">+</p>
              <p className="experience2__no">78</p>
            </div>
            <div className="experience2__face experience2__face--left">
              <p className="experience2__no">50</p>
              {/* <p className="experience2__plus">+</p> */}
              <div className='experience2__face_ext'>
                <p className="experience2__plus">+</p>
                <p>Clients Reached</p>
              </div>
            </div>
            <div className="experience2__face experience2__face--top">
              <p className="experience2__no">36</p>
              <p className="experience2__plus">+</p>
            </div>
            <div className="experience2__face experience2__face--bottom">
              <p className="experience2__no">10</p>
              <p className="experience2__plus">+</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
