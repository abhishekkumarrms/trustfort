import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import "./Experience.css";

export function Experience() {
    const [data] = useState([
        { count: 50, text: "Events Delivered" },
        { count: 78, text: "Brands & Institutions" },
        { count: 36, text: "Clients Reached" },
        { count: 10, text: "Years Experience" }
    ]);

    const sectionRef = useRef(null);
    const bgRef = useRef(null);

    useGSAP(() => {
        // 1. Parallax background effect
        gsap.to(bgRef.current, {
            yPercent: -20,
            ease: "none",
            scrollTrigger: {
                trigger: sectionRef.current,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
            }
        });

        // 2. Responsive fade-in
        gsap.fromTo(".experience__card", 
            { y: 50, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 1,
                stagger: 0.2,
                ease: "power3.out",
                scrollTrigger: {
                    trigger: sectionRef.current,
                    start: "top 85%",
                    toggleActions: "play none none reverse" 
                }
            }
        );
    }, { scope: sectionRef });

    return (
        <section className="experience" ref={sectionRef}>
            {/* Background image style removed, but div kept for parallax movement */}
            <div
                className="experience__background"
                ref={bgRef}
            ></div>
            
            <div className="experience__container">
                {data.map((elem, ind) => (
                    <div className="experience__card" key={ind}>
                            <p className="experience__card__count">
                                {elem.count}<span className="experience__card__plus">+</span>
                            </p>
                            <div className="experience__card__text">{elem.text}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}