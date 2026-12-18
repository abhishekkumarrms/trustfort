import { useEffect, useId, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./ClientBentoGrid.css";

type Client = {
  name: string;
  wordmark?: string;
  logoSrc?: string;
  href?: string;
  size?: string;
  tone?: string;
  monogram?: string;
  className?: string;
};

type ClientBentoGridProps = {
  clients?: Client[];
  title?: string;
  eyebrow?: string;
  description?: string;
  className?: string;
};

// Replace these wordmarks with your own client data or provide logoSrc for each client.
export const DEFAULT_CLIENTS = [
  {
    name: "Ministry of Education",
    wordmark: "MINISTRY OF EDUCATION",
    tone: "government",
    size: "feature",
    monogram: "भारत",
  },
  { name: "vivo", wordmark: "vivo", tone: "vivo", size: "regular" },
  { name: "ACC", wordmark: "ACC", tone: "acc", size: "compact" },
  { name: "Parryware", wordmark: "Parryware", tone: "parryware", size: "regular" },
  { name: "Zepto", wordmark: "zepto", tone: "zepto", size: "compact" },
  { name: "Godrej Properties", wordmark: "Godrej  /  PROPERTIES", tone: "godrej", size: "wide" },
  { name: "Valvoline", wordmark: "Valvoline", tone: "valvoline", size: "regular" },
  { name: "MakeMyTrip", wordmark: "make my trip", tone: "makemytrip", size: "wide" },
  { name: "LIC", wordmark: "LIC", tone: "lic", size: "compact" },
  { name: "eKart", wordmark: "eKart", tone: "ekart", size: "regular" },
  { name: "Myntra", wordmark: "Myntra", tone: "myntra", size: "compact" },
  { name: "Flipkart", wordmark: "Flipkart", tone: "flipkart", size: "regular" },
  { name: "BLive", wordmark: "b:live", tone: "blive", size: "regular" },
];

/**
 * ClientBentoGrid
 *
 * Props:
 * - clients: [{ name, wordmark?, logoSrc?, href?, size?, tone? }]
 * - title: section title
 * - eyebrow: small label above the title
 * - description: short supporting sentence (set to "" to hide)
 * - className: optional class for the section wrapper
 */
export default function ClientBentoGrid({
  clients = DEFAULT_CLIENTS as Client[],
  title = "Our clients",
  eyebrow = "Good company, great work",
  description = "A few of the teams we’ve had the pleasure of working with.",
  className = "",
}: ClientBentoGridProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingId = useId();
  const introRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current || !introRef.current || !gridRef.current) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.from(introRef.current!.querySelectorAll(".client-bento__eyebrow, .client-bento__title, .client-bento__description, .client-bento__count"), {
        y: 22,
        autoAlpha: 0,
        duration: 0.8,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: introRef.current,
          start: "top 88%",
          once: true,
        },
      });

      const cards = gridRef.current!.querySelectorAll(".client-bento__card");
      gsap.from(cards, {
        y: 34,
        scale: 0.97,
        autoAlpha: 0,
        duration: 0.75,
        stagger: {
          each: 0.065,
          from: "start",
          grid: "auto",
        },
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: gridRef.current,
          start: "top 82%",
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [clients]);

  return (
    <section
      ref={sectionRef}
      className={`client-bento ${className}`.trim()}
      aria-labelledby={headingId}
    >
      <div className="client-bento__inner">
        <header className="client-bento__intro" ref={introRef}>
          <div className="client-bento__intro-copy">
            {eyebrow && <p className="client-bento__eyebrow">{eyebrow}</p>}
            <h2 className="client-bento__title" id={headingId}>
              {title}<span className="client-bento__title-period">.</span>
            </h2>
            {description && (
              <p className="client-bento__description">{description}</p>
            )}
          </div>
          <div className="client-bento__count" aria-label={`${clients.length} clients shown`}>
            <span className="client-bento__count-number">
              {String(clients.length).padStart(2, "0")}
            </span>
            <span className="client-bento__count-label">CLIENTS<br />& PARTNERS</span>
          </div>
        </header>

        <div className="client-bento__grid" ref={gridRef} aria-label={`${clients.length} clients and partners`}>
          {clients.map((client, index) => {
            const cardClass = [
              "client-bento__card",
              `client-bento__card--${client.size || "regular"}`,
              client.tone ? `client-bento__card--${client.tone}` : "",
              client.className || "",
            ].filter(Boolean).join(" ");

            const contents = (
              <>
                <span className="client-bento__index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="client-bento__logo-wrap">
                  {client.logoSrc ? (
                    <img
                      className="client-bento__logo-image"
                      src={client.logoSrc}
                      alt={client.name}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="client-bento__wordmark" aria-hidden="true">
                      {client.monogram && (
                        <span className="client-bento__monogram">{client.monogram}</span>
                      )}
                      <span>{client.wordmark || client.name}</span>
                    </span>
                  )}
                </span>
                <span className="client-bento__card-name">{client.name}</span>
                <span className="client-bento__arrow" aria-hidden="true">↗</span>
              </>
            );

            return client.href ? (
              <a
                className={cardClass}
                href={client.href}
                key={`${client.name}-${index}`}
                aria-label={client.name}
                target={client.href.startsWith("http") ? "_blank" : undefined}
                rel={client.href.startsWith("http") ? "noreferrer" : undefined}
              >
                {contents}
              </a>
            ) : (
              <div
                className={cardClass}
                key={`${client.name}-${index}`}
                aria-label={client.name}
              >
                {contents}
              </div>
            );
          })}
        </div>

        <div className="client-bento__footer" aria-hidden="true">
          <span className="client-bento__footer-line" />
          <span>TRUST IS BUILT TOGETHER</span>
          <span className="client-bento__footer-line" />
        </div>
      </div>
    </section>
  );
}
