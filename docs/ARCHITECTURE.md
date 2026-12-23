# Architecture

```
 visitor ──> website server ──(page details)──┐
    │                                         ▼
    ├────────── content, forms ────────────> API ──> PostgreSQL <── worker (video, email)
    │                                         │            │           │
 editor ──> admin panel ── session cookie ────┘            │           │
    │                                         └── private bucket <─────┤
    └──────── images and videos <── CDN <──────── public bucket <──────┘
```

## Decisions

**One field definition.** Every page section, setting and content type is described once in `backend/app/content/`.
The API validates against it and the admin panel draws its forms from it.

**Working copy and published copy.** Editing changes the working copy only. Publishing checks the whole record and
copies it to a `published` column. Public endpoints read only that column, so a half-finished edit cannot reach the
website. Content updates never need a deployment. Each publish also stores a revision that can be restored.

**One record per fact.** The homepage, the Services page and project links read the same service rows. The logo strip
stores the order and visibility of client records, not copies of them.

**PostgreSQL is the queue.** Video encoding and email run in the worker, which claims jobs with
`FOR UPDATE SKIP LOCKED`. No Redis or message broker is needed. Several workers can run side by side.

**The website survives an API failure.** Published content loads in the route loaders while the preloader shows. If
the API is slow or down, the website uses the last good copy in the browser, then the content built in from
`content/seed.json`. Contact forms then ask visitors to email instead.

**Page details for search engines.** `server/server.mjs` asks the API for the title, description, sharing image,
canonical address, structured data and status of each path and writes them into the HTML. It also answers real 404s,
follows redirects from the admin panel and passes on `sitemap.xml` and `robots.txt`. It has no dependencies.

**Forms are data.** A form is a record with ordered fields, validation and conditions. The Contact page and Guided
Contact read the same published version, and the API checks each submission against it again. Every enquiry keeps a copy
of the form as the visitor saw it, so changing a form never alters old enquiries.

**Previews use the website's own components.** `src/shared/` and `admin/src/shared/`, `src/cms/Slideshow.tsx` and
`admin/src/components/slideshow.tsx`, and `src/cms/hero-look.ts` and `admin/src/lib/hero-look.ts` are identical copies.
Change both together: a test compares them.

## Publishing

1. An editor saves. The API checks types and lengths and stores the working copy. If someone else saved in between, the
   save is refused rather than overwriting their work.
2. Preview opens the real website with a signed link that lasts one hour. Preview pages are never cached or indexed.
3. Publish checks required fields, media and approvals, then replaces the published copy in one transaction.
4. Browsers revalidate content on every visit with an ETag, so the change shows on the next page load.

## Images and video

1. The API checks the real type of each upload, stores the original in the private store, and makes WebP versions of
   images with location data removed. SVG files are cleaned of scripts.
2. Videos become a job. The worker encodes H.264 and VP9 at up to 1080p and 720p, never larger than the source, without
   sound, plus a poster. A failed job can be retried in the media library, and a job interrupted by a restart is picked
   up again.
3. Only finished versions go to the public store. Their names change when their content changes, so they are cached
   for a year.

Speed, brightness, contrast and the other hero settings are applied in the browser and never change the file.
"Make a slowed copy" creates a separate media item.

## Website code

- `src/router/routes.tsx`: pages, each loaded on demand
- `src/cms/`: content loading, fallback and page details
- `src/config/app.config.ts`: navbar themes, preloader, page transitions, smooth scrolling
- `src/pages/`: one folder per page
