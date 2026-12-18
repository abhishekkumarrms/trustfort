# Navbar Theming

This guide explains how to control the colours, background and scroll behaviour of the navbar, both globally and for each page.

## Overview

The navbar has two visual states:

| State | When it applies |
| --- | --- |
| **top** | The page is scrolled up to `scrollThreshold` pixels or less |
| **scrolled** | The page is scrolled more than `scrollThreshold` pixels |

The colours and the desktop menu collapse have separate thresholds. `scrollThreshold` controls the colours. `menuThreshold` controls when the desktop links collapse into the hamburger.

Each state sets two values:

- `color`: the text colour, which the navigation links and the logo icon both use
- `background`: the navbar background (any CSS colour, including `transparent` or `rgba(...)`)

Colours change with a 0.4 s transition.

## Where things live

| File | Purpose |
| --- | --- |
| `src/config/app.config.ts` | Global defaults and named themes (`appConfig.navbar`) |
| `src/router/routes.tsx` | Per-page overrides, set in each route's `handle` |
| `src/router/types.ts` | The `RouteHandle` type that describes the `handle` options |
| `src/components/layout/Navbar.tsx` | Reads the active theme and scroll position, then applies them |
| `src/components/icon.tsx` | The logo icon. It uses the navbar's `color` |

## Global configuration

In `src/config/app.config.ts`:

```ts
navbar: {
  scrollThreshold: 80,      // default scroll distance (px) before the colours switch to the scrolled style
  menuThreshold: 80,        // default scroll distance (px) before desktop links collapse into the hamburger
  defaultTheme: 'light',    // theme used by routes that don't set one
  themes: {
    light: {
      top: { color: '#111111', background: 'transparent' },
      scrolled: { color: '#111111', background: 'rgba(255, 255, 255, 0.92)' },
    },
    dark: {
      top: { color: '#ffffff', background: 'transparent' },
      scrolled: { color: '#111111', background: 'rgba(255, 255, 255, 0.92)' },
    },
  },
},
```

- **`scrollThreshold`** and **`menuThreshold`** are the fallbacks for any route that doesn't set its own.
- **`themes`** is a named collection. Add as many as you need, for example `brand` or `minimal`.

## Per-page configuration

Each route can set a `handle` in `src/router/routes.tsx`:

```tsx
{
  index: true,
  lazy: () => import('@/pages/home'),
  handle: { navbarTheme: 'dark', scrollThreshold: 400 } satisfies RouteHandle,
},
```

A `handle` accepts these options:

| Option | Type | Description |
| --- | --- | --- |
| `navbarTheme` | `string` or `NavbarTheme` | A theme name from `themes`, or a full theme object for this page only |
| `scrollThreshold` | `number` | Scroll distance in pixels before the colours switch to the scrolled style, for this page only |
| `menuThreshold` | `number` | Scroll distance in pixels before desktop links collapse into the hamburger, for this page only |

Both options are optional. Anything you leave out uses the global default.

### Using a named theme

Set `navbarTheme` to the name of a theme in the config:

```tsx
handle: { navbarTheme: 'dark' }
```

### Using an inline theme

Set `navbarTheme` to a theme object to style one page without adding a named theme:

```tsx
{
  path: 'about',
  lazy: () => import('@/pages/about'),
  handle: {
    scrollThreshold: 200,
    navbarTheme: {
      top: { color: '#ffffff', background: 'transparent' },
      scrolled: { color: '#ffffff', background: '#e01e37' },
    },
  },
},
```

An inline theme must include both `top` and `scrolled`.

## Resolution rules

When a page loads, the navbar works out its settings like this:

1. **Theme:** Routes are checked from the deepest page upwards, and the first `navbarTheme` found is used.
   - A string is looked up in `themes`.
   - An object is used as-is.
   - If the name isn't in `themes`, or nothing is set, `defaultTheme` is used.
2. **Thresholds:** `scrollThreshold` and `menuThreshold` are each resolved the same way, falling back to their config values.
3. **State:** If the scroll position is greater than `scrollThreshold`, the `scrolled` colours are applied. If it's greater than `menuThreshold`, the desktop links collapse into the hamburger.

## Logo icon

The icon in the navbar uses the same `color` as the links, so it always matches the text. You don't need to configure it separately.

## Examples

### Transparent navbar over a hero image, then a solid bar

```tsx
handle: {
  scrollThreshold: 500,
  navbarTheme: {
    top: { color: '#ffffff', background: 'transparent' },
    scrolled: { color: '#111111', background: '#ffffff' },
  },
},
```

### Solid red bar on a single page

```tsx
handle: {
  navbarTheme: {
    top: { color: '#ffffff', background: '#e01e37' },
    scrolled: { color: '#ffffff', background: '#e01e37' },
  },
},
```

### Same appearance everywhere, with no scroll change

Set both states to the same colours, so scrolling doesn't change anything:

```tsx
handle: {
  navbarTheme: {
    top: { color: '#111111', background: '#ffffff' },
    scrolled: { color: '#111111', background: '#ffffff' },
  },
},
```

## Tips

- Use `rgba(...)` for a slightly transparent bar. For example, `rgba(255, 255, 255, 0.92)` gives a soft frosted look.
- Choose a text colour that contrasts with the background at each state. The icon and links both use it, so check them together.
- Check each page after changing its threshold, especially pages with video or images at the top.

## Contact link and full-page menu

The navbar shows only the logo, a **Contact** link and a **hamburger** button. The hamburger opens a full-page menu that lists every item in `navigation`.

Configure both in `src/config/app.config.ts`:

```ts
navbar: {
  // ...
  contact: { label: 'Contact', to: '/contact' },   // the single link shown on the bar
  menu: { background: '#111111', color: '#ffffff' }, // full-page menu colours
},
```

- The menu's links are taken from `appConfig.navigation`, so adding or removing a page there updates the menu.
- While the menu is open, the navbar uses `menu.color` and a transparent background, so the logo, Contact link and hamburger stay visible over the menu.
- The hamburger's two lines turn into an X when open. Its colour follows the navbar text colour.
- The menu closes when you click a link, press **Escape**, or press the X button. Page scrolling is locked while it's open.

## Responsive layout

The navbar layout depends on screen width and scroll position:

| Screen | Top of page | After `menuThreshold` |
| --- | --- | --- |
| Desktop (width ≥ `navbar.desktopBreakpoint`) | Navigation links | Contact link and hamburger |
| Mobile and tablet | Hamburger only | Hamburger only |

Set the breakpoint in `src/config/app.config.ts`:

```ts
navbar: {
  // ...
  desktopBreakpoint: 1024, // px
},
```

On mobile and tablet, the Contact link is available in the full-page menu.

## Full-page menu layout

The full-page menu has three parts:

- **Menu links:** the items from `navigation`.
- **Image:** set `menu.image` to an image URL, for example `/images/menu.jpg` in `public/`. Leave it empty to show a grey placeholder.
- **Footer:** a title and text from `menu.extra`, and the social links from `menu.socials`.

```ts
menu: {
  background: '#111111',
  color: '#ffffff',
  image: '',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  ],
  extra: { title: 'Let’s work together', text: 'A short introduction or call to action.' },
},
```

On desktop the menu sits on the right and the image on the left. The footer runs across the bottom. On mobile and tablet, the menu comes first, then the image, then the footer. The layout switches at `navbar.desktopBreakpoint`.
