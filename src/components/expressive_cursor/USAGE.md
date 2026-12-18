# Ultra-Smooth React GSAP Cursor

A premium, component-based custom mouse follower built with **React**, **TypeScript**, and **GSAP**. The cursor tracks pointer coordinates directly in the DOM using `gsap.quickSetter()`, keeping high-frequency pointer movement out of React's render cycle.

A React Context API lets any descendant component morph the cursor, display text or JSX, apply custom styles, enable an inverse X-Ray effect, and choose how a popup is anchored around the mouse tip. Smooth appearance transitions and a short, cancellable reset delay help make the interaction feel organic without flickering as the pointer moves between nearby elements.

> **Implementation note:** This README describes the API expected by the examples below. Your `CursorContext`, `GlobalCursor`, and `CursorTrigger` implementations must expose these props and behavior for the examples to work as written.

## Features

- **High-performance pointer tracking:** `gsap.quickSetter()` updates cursor coordinates directly without updating React state on every pointer event.
- **Organic morphing animations:** Combine GSAP easing such as `expo.out` with carefully chosen CSS transitions for smooth shape, size, color, and scale changes.
- **Inverse / X-Ray mode:** The `inverse` prop enables a white cursor surface with `mix-blend-mode: difference` to invert colors beneath it.
- **Nine-way positioning:** Anchor the cursor popup at any of the nine combinations of top, center, and bottom with left, center, and right.
- **Anti-flicker behavior:** A cancellable, short reset delay lets the cursor transition between nearby trigger elements without flashing back to its default state.
- **Component-based API:** Trigger custom cursor states from components anywhere inside the provider without prop drilling.
- **Rich cursor content:** Render strings, JSX, icons, or React components inside the cursor.
- **TypeScript support:** Typed React nodes and CSS properties work well with strict TypeScript settings, including `verbatimModuleSyntax`.

## Requirements

- React
- GSAP
- `CursorProvider`, `GlobalCursor`, and `CursorTrigger` components
- A `useCursor` hook exported from the cursor context module

## 1. Installation

Install GSAP with your package manager:

```bash
npm install gsap
```

Or with Yarn:

```bash
yarn add gsap
```

## 2. Global CSS

Add the base styles to your global stylesheet, such as `src/index.css` or `src/App.css`.

```css
/* Use the custom cursor on devices that have a precise pointer. */
@media (hover: hover) and (pointer: fine) {
  *,
  *::before,
  *::after {
    cursor: none !important;
  }

  .custom-cursor {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    will-change: transform;

    /* Animate appearance properties, not pointer position. */
    transition:
      width 0.3s cubic-bezier(0.22, 1, 0.36, 1),
      height 0.3s cubic-bezier(0.22, 1, 0.36, 1),
      border-radius 0.3s cubic-bezier(0.22, 1, 0.36, 1),
      background-color 0.3s ease,
      color 0.3s ease,
      box-shadow 0.3s ease;
  }
}
```

The `.custom-cursor` class must be applied to the cursor element rendered by `GlobalCursor`. `pointer-events: none` is essential: it lets clicks and hover events pass through the visual cursor to the page underneath.

**Animation tip:** Avoid adding a CSS transition to `transform` if GSAP is directly setting the cursor's `x` and `y` coordinates. Transitioning the transform can make the cursor lag behind the pointer. Use CSS transitions for appearance properties and GSAP for direct position updates and intentional scale animations.

**Accessibility note:** Hiding the native cursor globally can make an interface harder to use if the custom cursor is unavailable. Scope the behavior to fine-pointer devices, preserve normal keyboard focus indicators, and test the page on touchscreens and with assistive technologies.

## 3. Mount the Provider and Global Cursor

Wrap your application with `CursorProvider` and mount `GlobalCursor` **once** near the root of the React tree.

```tsx
import { CursorProvider } from './components/CursorContext';
import GlobalCursor from './components/GlobalCursor';
import YourAppContent from './YourAppContent';

export default function App() {
  return (
    <CursorProvider>
      <GlobalCursor />
      <YourAppContent />
    </CursorProvider>
  );
}
```

Adjust the import paths to match your project. `CursorTrigger` and `useCursor` must be used within the same `CursorProvider`.

## 4. Usage with `CursorTrigger`

Wrap an element with `CursorTrigger` to activate custom cursor content and styling while the pointer is over that element.

### Basic text popup

```tsx
import CursorTrigger from './components/CursorTrigger';

export function DetailsCard() {
  return (
    <CursorTrigger cursorContent="View Details">
      <div className="card">
        Hover over this card to see the custom cursor.
      </div>
    </CursorTrigger>
  );
}
```

### Custom size, color, and shape

Pass React `CSSProperties` through `cursorStyles` to customize the active cursor.

```tsx
import CursorTrigger from './components/CursorTrigger';

export function PlayButton() {
  return (
    <CursorTrigger
      cursorContent="Play Video"
      cursorStyles={{
        width: '120px',
        height: '40px',
        backgroundColor: '#ff4757',
        borderRadius: '8px',
        color: '#fff',
      }}
    >
      <button type="button" className="my-button">
        Hover me
      </button>
    </CursorTrigger>
  );
}
```

The exact appearance also depends on the base styles in `GlobalCursor`. Set dimensions explicitly when you want a predictable popup size.

### Render JSX or a React component

`cursorContent` accepts a `ReactNode`, so the popup can display JSX, icons, or a component instead of plain text.

```tsx
import CursorTrigger from './components/CursorTrigger';

export function LaunchCard() {
  return (
    <CursorTrigger
      cursorContent={<span>🚀 Launch</span>}
      cursorStyles={{
        width: '140px',
        height: '56px',
        display: 'flex',
        gap: '8px',
        backgroundColor: '#ff4757',
        borderRadius: '25px',
        color: '#fff',
      }}
    >
      <div className="launch-pad">Hover here to launch</div>
    </CursorTrigger>
  );
}
```

A reusable component is also valid, for example `cursorContent={<PlayIcon />}`, provided `PlayIcon` is imported and renders content that fits inside the cursor.

## 5. Inverse / X-Ray mode

Set `inverse` to enable the inverse cursor effect. The cursor surface should use a white background and `mix-blend-mode: difference`, causing the pixels beneath it to appear inverted.

```tsx
import CursorTrigger from './components/CursorTrigger';

export function XRayCard() {
  return (
    <CursorTrigger
      cursorContent={<span>X-RAY VISION</span>}
      inverse={true}
      cursorStyles={{
        width: '150px',
        height: '50px',
        borderRadius: '999px',
        fontWeight: 700,
      }}
    >
      <div className="dark-card">
        Hover here to invert the colors beneath the cursor.
      </div>
    </CursorTrigger>
  );
}
```

The cursor element in `GlobalCursor` should apply the inverse blending style when `inverse` is active. A typical implementation uses the following styles:

```tsx
function getInverseStyles(inverse: boolean): React.CSSProperties {
  return inverse
    ? {
        backgroundColor: '#fff',
        mixBlendMode: 'difference',
      }
    : {};
}
```

Merge these styles with the cursor's base styles and the active `cursorStyles`. If you allow custom styles to override the inverse surface, document that precedence so the effect remains predictable.

## 6. Nine-way popup positioning

Use the `position` prop to select where the popup is anchored relative to the mouse tip. The cursor implementation should calculate the corresponding alignment and transform origin so the popup grows in the intended direction while tracking the pointer.

```tsx
import CursorTrigger from './components/CursorTrigger';

export function PositionedExamples() {
  return (
    <div className="examples">
      <CursorTrigger
        cursorContent="Above mouse"
        position="top-center"
        cursorStyles={{
          width: '100px',
          height: '30px',
          backgroundColor: '#111',
          color: '#fff',
        }}
      >
        <button type="button">Hover for top-center</button>
      </CursorTrigger>

      <CursorTrigger
        cursorContent="Centered"
        position="center-center"
        cursorStyles={{
          width: '80px',
          height: '80px',
          borderRadius: '50%',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          color: '#fff',
        }}
      >
        <button type="button">Hover for center-center</button>
      </CursorTrigger>
    </div>
  );
}
```

Supported `position` values:

| Position | Behavior |
| --- | --- |
| `top-left` | Anchors the popup above and to the left of the pointer. |
| `top-center` | Anchors the popup above the pointer. |
| `top-right` | Anchors the popup above and to the right of the pointer. |
| `center-left` | Vertically centers the popup, extending to the left. |
| `center-center` | Centers the popup on the pointer; useful when the custom cursor replaces the pointer itself. |
| `center-right` | Vertically centers the popup, extending to the right. |
| `bottom-left` | Anchors the popup below and to the left of the pointer. |
| `bottom-center` | Anchors the popup below the pointer. |
| `bottom-right` | Anchors the popup below and to the right of the pointer; the default. |

## 7. Organic animations and anti-flicker behavior

For a liquid, organic feel, keep pointer tracking and visual transitions separate:

- Use `gsap.quickSetter()` for immediate coordinate updates during pointer movement.
- Use GSAP timelines or tweens with an ease such as `expo.out` for deliberate entry, scale, or exit animations.
- Use CSS `cubic-bezier(...)` transitions for dimensions, border radius, background color, and shadow where appropriate.
- Avoid animating pointer coordinates with React state or stacking multiple competing transitions on `transform`.

To avoid flicker when moving between adjacent triggers, the cursor context should defer its reset briefly and cancel that pending reset as soon as another trigger activates. The active cursor content should not be removed before its exit animation has a chance to finish. Keep the delay short so the cursor remains responsive; the exact duration is an implementation choice and can be tuned to the design.

## 8. API reference

### `CursorTrigger` props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | Required | The element or elements that activate the cursor state. |
| `cursorContent` | `ReactNode` | Required | Text, JSX, or a React component to render inside the cursor. |
| `cursorStyles` | `CSSProperties` | `{}` | Inline style overrides for the active cursor, such as dimensions, color, and border radius. |
| `inverse` | `boolean` | `false` | Enables the inverse / X-Ray blending effect. |
| `position` | `CursorPosition` | `'bottom-right'` | Selects one of the nine cursor popup anchor positions. |
| `className` | `string` | `undefined` | Optional class name applied to the trigger wrapper. |

### `CursorPosition` type

```tsx
export type CursorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center-center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';
```

### `useCursor` hook

Use `useCursor` to control cursor content manually without adding a `CursorTrigger` wrapper. The example below uses the expected argument order: content, optional styles, inverse flag, and position.

```tsx
import { useCursor } from './components/CursorContext';

export function CustomButton() {
  const { setCursor, resetCursor } = useCursor();

  return (
    <button
      type="button"
      onPointerEnter={() =>
        setCursor(
          <span>Hook Trigger</span>,
          { backgroundColor: 'blue', color: '#fff' },
          false,
          'center-center',
        )
      }
      onPointerLeave={resetCursor}
    >
      I am a custom button
    </button>
  );
}
```

Expected method signatures:

```tsx
type SetCursor = (
  content: React.ReactNode,
  styles?: React.CSSProperties,
  inverse?: boolean,
  position?: CursorPosition,
) => void;

type ResetCursor = () => void;
```

Use these methods only inside components rendered under `CursorProvider`. If your actual hook has a different signature, update the example and the implementation together.

## 9. TypeScript notes

For projects using `verbatimModuleSyntax`, keep type-only imports separate from runtime imports.

```tsx
import type { CSSProperties, ReactNode } from 'react';

export type CursorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center-center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type CursorTriggerProps = {
  children: ReactNode;
  cursorContent: ReactNode;
  cursorStyles?: CSSProperties;
  inverse?: boolean;
  position?: CursorPosition;
  className?: string;
};
```

If `CursorPosition` is declared in another file, import it with `import type` when it is used only as a type.

## 10. Troubleshooting

**The cursor does not appear.** Confirm that `GlobalCursor` is mounted inside `CursorProvider`, the global stylesheet is loaded, and the rendered element has the `.custom-cursor` class.

**The cursor disappears or flickers while moving between elements.** Check that trigger leave events defer the reset briefly and that entering a new trigger cancels the pending reset. Avoid clearing content before the exit animation completes.

**The inverse effect does not invert colors.** Ensure the active cursor surface has a white background and `mix-blend-mode: difference`. Check parent elements for stacking contexts, opacity, filters, or other styles that may affect blending.

**The popup appears on the wrong side of the pointer.** Verify that `position` is passed through the context and that `GlobalCursor` uses it for both anchor alignment and transform origin.

**Clicks do not reach the page.** Ensure `.custom-cursor` has `pointer-events: none`.

**The cursor lags behind the pointer.** Avoid storing pointer coordinates in React state. Use `gsap.quickSetter()` for direct updates, and do not apply CSS transitions to the transform used for pointer tracking.

**The native cursor disappears on touch devices.** Scope cursor-hiding styles to fine-pointer devices and provide a usable fallback for touch and keyboard interactions.

## Implementation summary

- Track pointer coordinates with `gsap.quickSetter()` rather than React state.
- Use Context to share cursor content, styles, inverse mode, and positioning.
- Mount one `GlobalCursor` inside `CursorProvider`.
- Use `CursorTrigger` for declarative hover effects and `useCursor` for manual control.
- Animate appearance with GSAP easing and CSS transitions, while keeping pointer tracking immediate.
- Defer reset briefly and cancel the pending reset when a new trigger becomes active to reduce flicker.
