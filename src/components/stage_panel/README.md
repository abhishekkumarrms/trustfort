# Stage panel transition

The "next section slides up over the previous one" effect, as two reusable pieces:

- **`useRecedeBehind`** on the section underneath: it holds still (pinned, no extra
  scroll space), its media shrinks into a rounded frame, a shade darkens it and its
  content lifts away.
- **`<RisePanel>`** around the next section's content: it rises inset with rounded
  top corners and widens to full-bleed as it lands.

Both are skipped for users with "reduce motion" turned on.

## Example

```tsx
// Section underneath
function Showreel() {
  const sectionRef = useRef<HTMLElement>(null)
  const mediaRef = useRef<HTMLDivElement>(null)   // overflow: hidden
  const shadeRef = useRef<HTMLDivElement>(null)   // black, opacity: 0
  const contentRef = useRef<HTMLDivElement>(null)
  useRecedeBehind(sectionRef, { media: mediaRef, shade: shadeRef, content: contentRef })

  return (
    <section ref={sectionRef} style={{ position: 'relative', zIndex: 0, height: '100svh' }}>
      <div ref={mediaRef}>…video / image…<div ref={shadeRef} /></div>
      <div ref={contentRef}>…text…</div>
    </section>
  )
}

// Next section
function Services() {
  return (
    <section>
      <RisePanel inset="5%" radius="3rem" style={{ '--rise-panel-bg': '#f4f1eb' } as React.CSSProperties}>
        …content…
      </RisePanel>
    </section>
  )
}
```

Options:
- `RisePanel`: `inset` (start side inset), `radius` (start top corners), `start` / `end`
  (ScrollTrigger positions), background via `--rise-panel-bg`.
- `useRecedeBehind`: `{ scale, radius, shadeOpacity }` as the third argument.
