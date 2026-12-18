# Brand cursors

The hover cursor for each client in the marquee. Each design is a small "event artifact".

| Key | Design |
| --- | --- |
| `pass` | Lanyard badge |
| `ticket` | Admit-one ticket with tear-off stub |
| `wristband` | Event wristband |
| `stamp` | Rubber stamp with rotating text ring |
| `tag` | All-access tag |
| `sticker` | Round die-cut sticker |
| `cue` | Show-control cue card |
| `led` | LED stage screen |
| `label` | Kraft shipping label (logistics brands) |

## Add a business

One line in `src/pages/home/components/Partners.data.ts`:

```ts
{ id: 'tally', name: 'Tally', details: ['Business software'], cursor: 'ticket', accent: '#1a73e8', ink: '#fff' },
```

- `cursor`: any key from the table above (TypeScript autocompletes it). If omitted, designs are cycled.
- `accent`: brand colour. `ink`: text colour on top of it (default white; use dark for light colours).
- Logo: drop `tally.svg` into `src/assets/partners/`. Designs that show a mark use it automatically.

## Add a cursor design

1. Create `variants/Polaroid.tsx` (+ `Polaroid.module.css`):

```tsx
import type { CursorDefinition } from '../types'
import { Mark } from '../Mark'
import S from '../shared.module.css'
import V from './Polaroid.module.css'

export const polaroid: CursorDefinition = {
  shell: { width: '180px', height: '210px', rotate: '5deg' }, // popup size + tilt
  Component: ({ name, logo, accent, number, total }) => (
    <div className={`${S.base} ${V.polaroid}`}>
      <Mark name={name} logo={logo} />
    </div>
  ),
}
```

2. Register it in `registry.ts`: import it and add `polaroid,` to `cursorRegistry`.

That's it: `cursor: 'polaroid'` now works in the data file.

Inside a design, the brand colours are CSS variables: `var(--accent)` and `var(--ink)`.
Shared helpers in `shared.module.css`: `.base` (fills the popup), `.name`, `.logo`, `.small`, `.barcode`.
