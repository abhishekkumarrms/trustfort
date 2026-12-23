# Client handover

State on 23 December 2026.

## What is delivered

| Item | Where |
| --- | --- |
| Source code: website, admin panel, API, worker | `src/`, `server/`, `admin/`, `backend/` |
| Starting content, images and footage | `content/`, `src/assets/`, `media-src/`, `public/video/` |
| Database migrations | `backend/migrations/` |
| Container images | `server/Dockerfile`, `admin/Dockerfile`, `backend/Dockerfile`, `compose.yaml` for local use |
| AWS templates | `deploy/aws/` |
| Settings, all explained | `.env.example`, `admin/.env.example`, `backend/.env.example` |
| Automated tests | `backend/tests/`, `admin/tests/`, `server/server.test.mjs`, `e2e/` |
| Documentation | `README.md` and `docs/` |

The system needs no service, account or licence key from its developers. It contains no built-in user, remote control
or switch-off function. Every administrator is created by you, see [Deployment](DEPLOYMENT_AWS.md).

Outside services: Cloudflare Turnstile and an SMTP server, both optional and off until set. Articles can embed YouTube
and Vimeo videos if an editor adds them. Fonts and menu photos are served from the website itself.

## What the admin panel controls

| Area | Included |
| --- | --- |
| Homepage | Hero video with processing, separate phone video, presets, brightness, contrast and other settings, speed; carousel of up to five photos with timing and transitions; client logos with order and visibility; order and visibility of sections |
| Services | Services, and related work with pictures shown on hover, touch and keyboard focus |
| Contact forms | Add, change, order, switch off and remove fields; required fields, dropdown options, conditions, file uploads; versions; old enquiries keep the form they were sent with |
| Content | Projects, clients, testimonials, articles with categories, tags, authors and scheduling |
| Website | Page texts, navigation, footer, contact details, social links, branding, search details, policies, redirects |
| Media | Images, videos and documents with folders, search, replacement and a list of uses |
| Enquiries | Status, notes and private files |
| Administration | Users, roles, permissions, activity log |

## Test results

Run on 23 December 2026 on a development computer.

| Check | Result |
| --- | --- |
| API and worker tests: sign-in, permissions, content, forms, enquiries, uploads, video, storage | 107 passed |
| Admin panel: types, lint, unit tests | Passed, 18 tests |
| Website: types, lint, build | Passed. Lint shows 5 style warnings and no errors |
| Website server tests | 5 passed |
| End-to-end tests in Chrome: editing to published website, forms, files, permissions, offline website | 20 passed |
| Migrations on an empty database, and comparison with the models | Passed, no difference |
| Admin panel layout, 34 pages at 5 screen sizes from 390 to 1440 pixels | No sideways overflow, no console errors |
| Dialogs, menus and media library at 5 sizes, including a phone on its side | All inside the screen |
| Website, 10 pages at 3 sizes | No overflow, script errors, blocked files or broken images |
| All images together from an empty database (`docker compose`) | Started and healthy |
| Production settings with an S3 compatible test server: seed, uploads, video, private and public files | Passed |
| Database dump and restore into a new database | Same number of rows in all 36 tables |
| Known vulnerabilities in dependencies | npm: 0. Python: 1 without a fix, in a part that is not used, see [Security](SECURITY.md) |
| Search for secrets in the source and in the Git history | None found |

### Not tested

- Deployment to an AWS account: ECS, RDS, CloudFront, IAM roles and real S3. The templates were only checked for format.
- Sending email through a real SMTP server, and Turnstile with real keys.
- Safari, Firefox and physical phones. Tests used Chrome with phone-sized screens.
- Load with many visitors at once, and an independent penetration test.

## Before going live: content to confirm

These statements are in the starting content and could not be checked. Correct them in the admin panel.

1. **Projects.** Five of the six projects have general names ("Open-air festival main stage", "International government
   summit", "Large-format concert stage", "Branded exhibition stage", "Corporate celebration evening"). They were written
   as placeholders but read as completed work. Replace or unpublish them unless they are real.
2. **Figures.** "4.9" rating, "70+ happy customers", 50 events, 78 brands and institutions, 36 cities, 10 years.
3. **Rights.** Permission to use every photo and video, including pictures of public officials, and to show each client
   and government logo.
4. **Addresses.** Lucknow is shown on the Contact page; the footer shows Gurugram and Kanpur.
5. **Social links** are empty, so none are shown.
6. **Privacy policy and terms** are empty and stay hidden until written. The contact forms collect personal data, so
   publish a privacy policy first.

## Known limits

- The About page downloads about 30 MB of frames on large screens once a visitor scrolls, and about 4 MB before that.
  Phones and data-saver connections get a still picture instead.
- The opening animation holds the first view for about 2.5 to 3.5 seconds on the homepage. This is part of the design
  and set in `src/config/app.config.ts`.
- Some fallback images, used only when the API cannot be reached, are large PNG files, up to 9.8 MB.
- New contact forms appear under "All enquiries". The sidebar has direct links only for the three original forms.
- The interface and the content are in English only.
- Limits on public media, virus scans, two-factor sign-in and retention are listed in [Security](SECURITY.md).

## Still needed from you

- [ ] An AWS account with billing alarms, and a person responsible for it
- [ ] Access to DNS for the domain
- [ ] First deployment in staging, then production, with the checks in [Deployment](DEPLOYMENT_AWS.md)
- [ ] New secrets, made by you and kept in Secrets Manager
- [ ] An administrator account for each person
- [ ] An SMTP account and recipients, if enquiries should be announced by email
- [ ] Turnstile keys, if the contact forms receive spam
- [ ] Confirmation of the content above
- [ ] A retention time for enquiries
- [ ] A first restore exercise
