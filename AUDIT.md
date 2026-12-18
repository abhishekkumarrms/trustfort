# TrustFort website: audit report

Date: 18 December 2026. Scope: the full contents of `project2.zip`.

## 1. Summary

TrustFort is a marketing website for an event production and brand solutions company. It is a React single-page app with no backend of its own, set up for Cloudflare Pages. The design and animation work is largely complete, the code is well organised, and it builds cleanly. **It is not ready to launch**, mainly because of the contact forms and unfinished content.

Fix these first:

1. **The contact forms do not send anything.** They only try to open the visitor's email app, and uploaded files are lost (F1).
2. **Pressing Back during a page transition freezes the site** (F2).
3. **Template and placeholder content is live**, including a testimonial that praises another company (C1 to C5).
4. **The Figma token was shipped inside the zip** and should be replaced (S1).
5. **Pages are very heavy**: opening About on a phone downloads about 35 MB (P1).

### How it was checked

| Check | Result |
| --- | --- |
| `npm ci` and `npm run build` (TypeScript + Vite) | Pass |
| `npm run lint` | 9 warnings |
| `npm audit` | 3 vulnerable packages (2 critical, 1 high) |
| 11 URLs in headless Chrome, at 1440 px and 390 px wide | All rendered, no console errors or failed requests |
| Automated tests | None exist in the project |

Not checked: the live site, Safari, Firefox, real phones, slow networks, screen readers, and form delivery through a real endpoint. Findings marked **(confirmed)** were reproduced in the browser or build. The others come from reading the code.

## 2. How the project works

**Stack:** React 19, TypeScript 6, Vite 8, React Router 8, GSAP with ScrollTrigger (animation), Lenis (smooth scrolling), CSS Modules plus some plain CSS, Oxlint.

### Pages

| URL | Purpose | State |
| --- | --- | --- |
| `/` | Hero video, about, client logos, featured works, services, infrastructure, call to action | Built; some placeholder copy |
| `/about` | Scroll-driven footage, story, stats grid | Built; template copy remains |
| `/services` | Five services | Built |
| `/works` | Grid of six projects | Built; one real project |
| `/works/:slug` | Endless project feed | Built; five of six are placeholders |
| `/infrastructure` | Capabilities, with an animated stage drawing | Built |
| `/clients` | Client logos by sector | Built |
| `/contact` | Project, vendor and career forms | Interface built; no delivery |
| `/contact/guided` | The same forms, one question at a time | Interface built; no delivery; no link to it found in the site |
| anything else | 404 | Broken layout |

### Where things live

| To change | Edit |
| --- | --- |
| Routes and per-page navbar settings | `src/router/routes.tsx` |
| Menu, navbar, preloader | `src/config/app.config.ts` |
| Page transitions | `src/config/transitions.config.ts` |
| Contact details and form fields | `src/pages/contact/contact.data.ts` |
| Form delivery | `src/pages/contact/submitContact.ts` |
| Services page | `src/data/services.ts` |
| Projects | `src/pages/works/works.feed.ts`, card photos in `works/components/WorkGrid.tsx` |
| Clients | `src/pages/home/components/Partners.data.ts`, sectors in `src/pages/clients/clients.data.ts` |
| Infrastructure copy | `src/pages/infrastructure/infrastructure.data.ts` |
| Footer | `src/components/site_footer/SiteFooter.tsx` |
| Link preview domains and cache rules | `functions/_middleware.js`, `public/_headers`, `public/_routes.json` |

### Shared behaviour to know before editing

- `PageTransition` keeps the old page on screen while it animates out, then swaps in the new one. It also stops and restarts scrolling, so changes here affect every page.
- `useReveal` animates any element that has a `data-reveal`, `data-parallax` or `data-count` attribute.
- Sizes use `--s`, one design pixel on a 1440 px canvas, through the `u()` helper.
- Other pages' code downloads in the background after the first page loads.
- Several sections pick up images automatically from `src/assets/<folder>/`, in file name order.

## 3. Findings

Priority: **P0** before launch, **P1** soon, **P2** when convenient.

### Functionality

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| F1 | P0 | **Forms never submit (confirmed).** `VITE_CONTACT_ENDPOINT` is not set, so submitting makes no request and falls back to a `mailto:` link (`submitContact.ts:13`, `:49`). Visitors without an email app cannot send, and files, including the required CV, are not attached. | Build an endpoint or choose a form service that accepts files, then set the variable at build time. |
| F2 | P0 | **Back during a transition freezes the site (confirmed).** Going from Services to Work and pressing Back after 0.35 s left a strip of the curtain visible and scrolling locked. `PageTransition.tsx:55` returns early after the cleanup at `:85` has stopped the animation, so nothing restores the page. | On that path, reset the page and curtain, set the state to idle and restart Lenis. Also handle navigation during the enter animation. |
| F3 | P1 | The guided form's progress bar says "Sent" even when it only opened an email draft (`GuidedContactPage.tsx:163`). | Show "Sent" only for a real submission. |
| F4 | P1 | **The 404 page is broken (confirmed).** Its heading sits under the logo, with no page padding. | Design a proper 404 page. |
| F5 | P1 | Unknown project URLs show the first project instead of a 404 **(confirmed)** (`WorkFeedPage.tsx:19`). | Show the 404 page. |
| F6 | P1 | "Explore our Project →" on the home page is plain text, not a link (`FeaturedWorks.tsx:143`). The featured tiles are not links either. | Link them to `/works` and the projects. |
| F7 | P2 | "Learn More" on the home page reloads the whole site **(confirmed)** (`home/components/About.tsx:135`). | Use the router's `Link`. |
| F8 | P2 | The project feed never removes old projects **(confirmed)**: 40 scroll steps grew it from 2 to 28. Memory and animation work keep growing. | Cap the feed, or remove projects far off screen. |
| F9 | P2 | After a successful send, the file box would still show the old file name, because `reset()` does not clear its React state (`ContactForm.tsx:22`, `:120`). | Reset that state too. |

### Content (needs the client's input)

| ID | Priority | Finding |
| --- | --- | --- |
| C1 | P0 | The About testimonial reads "What felt impossible, **Lume** made real", attributed to "Sandeep Rajput, Founder" (`AboutBento.tsx:121`). This is template text naming another company. |
| C2 | P0 | The About heading "No hiring fuss, no onboarding wait just creativity on demand" is design-agency template copy (`AboutBento.tsx:36`). |
| C3 | P0 | The menu shows "Replace this with a short introduction or call to action." **(confirmed)** (`app.config.ts:80`). |
| C4 | P0 | Five of the six projects are marked as placeholders in the code, but state as fact that TrustFort delivered them (`works.feed.ts:81` onward). |
| C5 | P0 | The Central Zonal Council card on About uses a festival crowd photo, and the stage in it carries the word "wireless". The same festival imagery illustrates work TrustFort is said to have delivered. Confirm the source and usage rights of every photo. |
| C6 | P0 | Social links go to the home pages of Instagram, LinkedIn and others, not to TrustFort accounts. The menu and footer also list different networks. |
| C7 | P0 | Addresses disagree: Contact says Gomati Nagar, Lucknow, while the footer lists Gurugram and Kanpur (`SiteFooter.tsx:76`, `:83`). |
| C8 | P1 | The Central Zonal Council project says Varanasi in one place and "Location : Lucknow" in another (`works.feed.ts:70`). |
| C9 | P1 | Confirm the claims: "4.9/5" has no source, and "70+ happy customers" sits near "78+ brands & institutions". Also confirm permission to show client and government logos. |
| C10 | P1 | Some Work cards have mismatched photos: "concert stage" shows an exhibition pavilion, and "corporate evening" shows packaging boxes (`WorkGrid.tsx:50`, `:64`). |
| C11 | P2 | Services is missing from the footer links. The services text is also duplicated in three files, so edits can drift apart. |

### Security and privacy

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| S1 | P0 | `.env.local` in the zip contains a Figma token. It was not found in any other project file, including the built site, but anyone with the zip has it. I did not test whether it still works. | Revoke it in Figma and create a new one only if needed. Leave `.env.local` out of future zips. |
| S2 | P0 | The installed Vite version has a critical advisory about remote code execution through a network-exposed dev server. `vite.config.ts` sets `host: true`, which exposes it to the local network. | Run `npm audit fix`, and remove `host: true` unless testing on other devices. |
| S3 | P1 | The React Router advisories concern server rendering and data decoding, which this browser-only app does not appear to use. The `cross-spawn` one is Windows-only and arrives through the unused 3D packages. | Update the router; remove the 3D packages (M1). |
| S4 | P0 | The forms collect CVs, GST and PAN documents and phone numbers, but there is no privacy policy. | Publish one, and decide where data is kept and for how long. Get advice on India's DPDP Act. |
| S5 | P0 | There is no spam protection. File size is checked only in the browser. | Along with F1, add a bot check, rate limits, and file type and size checks on the server. |
| S6 | P2 | No site-wide security headers, such as a content security policy or framing protection. | Add them to `public/_headers`. |
| S7 | P2 | Menu photos load directly from Pexels **(confirmed)**, so they depend on a third party and send it visitor requests (`MenuPreview.tsx:21`). | Store the images in the project. |

### Performance

Data downloaded within 9 seconds of opening the page, uncached, without scrolling, on a fast local connection:

| Page | Download |
| --- | --- |
| About, phone size | 34.8 MB |
| Work, desktop | 18.9 MB |
| Home, desktop | 13.1 MB |
| Home, phone size | 10.6 MB |

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| P1 | P0 | About downloads all 266 animation frames (30 MB) on every device, including phones and data-saver connections. | Use fewer, smaller frames on desktop, and a still image or short video on phones. |
| P2 | P1 | Figma photos are far too large. `8be2e.png` is 9.8 MB and 4096 px wide, for a card about 440 px wide. `eff85.png` is 3.2 MB. Both are JPEGs with a `.png` name. | Convert to WebP or AVIF at about twice the display size. |
| P3 | P1 | The hero video is 6 to 7 MB on desktop and 3.5 to 4 MB on phones. The menu also preloads the phone version on every page. | Compress further, and load the menu video when the menu opens. |
| P4 | P2 | The main script is 491 KB (163 KB compressed). The preloader also covers the first visit for about 3 seconds regardless of loading speed. | Review what is bundled, and shorten the preloader. |
| P5 | P2 | The navbar re-renders on every scroll event (`Navbar.tsx:21`). | Update only when a threshold is crossed. |

### Search and sharing

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| E1 | P1 | Every page has the same title **(confirmed)**, description and preview text. | Set them per page. Link previews need this in the HTML, through prerendering or the existing middleware. |
| E2 | P1 | No `robots.txt`, sitemap, canonical URLs or business structured data. The same site can be served from several domains. | Add them, and redirect to one main domain. |
| E3 | P2 | Content appears only after JavaScript runs, and missing pages are likely served with a 200 status. | Prerender the pages and return a real 404. |

### Accessibility

Already good: reduced-motion support, form labels, keyboard support on the contact tabs, and image alt attributes.

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| A1 | P1 | The open menu does not trap keyboard focus, so it can move to the page behind. | Trap focus and return it to the menu button on close. |
| A2 | P2 | The client sector tabs lack the arrow-key support the contact tabs have (`ClientsPage.tsx:24`). | Reuse the contact tabs' behaviour. |
| A3 | P2 | The Infrastructure heading reads as "Ideasbuilt." in the page text **(confirmed)**, because there is no space between the words. | Add a space between the word elements. |
| A4 | P2 | Page changes are not announced, and focus is not moved to the new page. | Move focus to the new page's heading. |

### Code and maintenance

| ID | Priority | Finding | Fix |
| --- | --- | --- | --- |
| M1 | P1 | Unused 3D code: `three`, `@react-three/*` and `@types/three` are used only by `src/pages/home/components/dump/`. `@fontsource/archivo` is not used at all. | Delete the folder and packages together, because the build type-checks that folder. |
| M2 | P1 | Other leftovers: `src/assets/1.mp4` (34 MB), `_backup_pre_figma_2026-11-09/`, the old `Footer`, `stage_panel`, `WorkCard`, `Experience`, `AboutHero`, `AboutIntro`, `AboutPartner`, `data/clients.ts`, `data/works.ts`. None are used by the live site. | Commit the project first, then delete. Check that `1.mp4` is not the only copy of the source footage. |
| M3 | P1 | The project has no repository of its own. It sits untracked inside a Git repository rooted at the home folder. | Create a dedicated repository, confirming `.env.local` stays ignored. |
| M4 | P1 | No tests or automated checks. | Run build and lint on every push, and add browser tests for navigation and the forms. |
| M5 | P2 | The README is the default Vite template, and `docs/navbar-theming.md` partly differs from the current config. | Document setup, deployment and content editing. |
| M6 | P2 | `fetch-figma-assets.sh` uses links its own comments say expired around 16 November 2026. The banner script works only on macOS. | Remove or replace them. |

## 4. Recommended order of work

1. **Make it safe to work on:** S1, S2, M3.
2. **Fix what is broken:** F2, then F4 to F7.
3. **Make the forms work:** F1, F3, F9, S4, S5.
4. **Replace content:** C1 to C10, as the client supplies it.
5. **Reduce page weight:** P1 to P3.
6. **Prepare for launch:** E1, E2, A1, M4, then test on real phones and in Safari.
7. **Clean up:** M1, M2 and the remaining P2 items.

Steps 1, 2 and 5 can start now without client input.

## 5. Questions for the client

1. Where should form submissions go, and who should receive each type (project, vendor, career)?
2. Which address or addresses are correct?
3. What are the real social media links?
4. Which real projects can be shown, with which photos, and are the image rights cleared?
5. Is there a genuine testimonial, and a source for the 4.9 rating?
6. Is there written permission to display the client and government logos?
7. Which domain is the main one? The code lists `trustfort.in`, `www.trustfort.in`, `trustfort.d.cosmolith.in` and `trustfort.pages.dev`.
8. Should the guided contact form be linked, replace the standard form, or be removed?

## 6. Running the project

```bash
npm ci
npm run dev       # local development
npm run build     # type-check and build into dist/
npm run preview   # serve the build
npm run lint
```

Build-time variables: `VITE_CONTACT_ENDPOINT` (form delivery, currently unset) and `SITE_URL` (link previews, defaults to `https://trustfort.pages.dev`).
