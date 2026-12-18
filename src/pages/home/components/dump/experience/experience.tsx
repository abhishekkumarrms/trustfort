import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import './experience.css'

export function Experience() {
  const secRef = useRef<HTMLElement>(null)
  const objectRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: secRef.current,
          start: 'top top',
          end: '+=300%',
          scrub: 1,
          pin: true,
          pinSpacing: true,
          invalidateOnRefresh: true,
        },
      })

      tl.to(objectRef.current, {
        rotationY: 360,
        rotationX: 360,
        ease: 'none',
      })
      

      // tl.to(objectRef.current,{
      //   rotationX: 360,
      //   rotationY: 360,
      //   translateX:0,
      //   scale:1,
      //   ease: 'none',
      // })
    },
    { scope: secRef },
  )

  return (
    <section ref={secRef} className="experience">
      <div className="experience__wrapper">
        <div className="experience__object__container">
          <div ref={objectRef} className="experience__object">
            <div className="experience__object__face experience__object__face--1">
              <p>First</p>
            </div>
            <div className="experience__object__face experience__object__face--2">
              <p>Second</p>
              <p className="experience__no">50+</p>
              <p>Events Delivered</p>
            </div>
            <div className="experience__object__face experience__object__face--3">
              <p>Third</p>
            </div>
            <div className="experience__object__face experience__object__face--4">
              <p>Fourth</p>
              <p className="experience__no">78+</p>
              <p>Brands & Institutions</p>
            </div>
            <div className="experience__object__face experience__object__face--5">
              <p>Fifth</p>
            </div>
            <div className="experience__object__face experience__object__face--6">
              <p>Sixth</p>
            </div>
          </div>


          
        </div>
      </div>
    </section>
  )
}
