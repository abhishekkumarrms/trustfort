# Maintenance

## Routine

| When | What |
| --- | --- |
| Weekly | Look at failed videos in the media library, CloudWatch alarms and new enquiries marked as spam |
| Monthly | Update dependencies, run all checks, rebuild and release the images |
| Every three months | Practise a restore. Review users and roles. Delete enquiries past their retention time |
| Yearly | Plan updates of PostgreSQL, Python and Node.js |

## Updating dependencies

```sh
npm update && npm audit                                       # repository root, then the same in admin/ and e2e/
cd backend && uv lock --upgrade && uv sync
```

Then run every check in the README before a release.

## Common changes in the code

| Change | Where |
| --- | --- |
| Fields, limits and help text of a page section or content type | `backend/app/content/`. Both the API and the admin form follow. Show the new field on the website in `src/pages/`, and add its type in `src/cms/types.ts` |
| New database column | `backend/app/models/`, then a migration, see [Database](DATABASE.md) |
| Types of form fields, accepted file types | `backend/app/services/forms.py` and `src/shared/`, copied to `admin/src/shared/` |
| Video quality | `backend/app/services/video.py`. Only new uploads are affected |
| Navbar colours, scroll distances, preloader, page transitions | `src/config/app.config.ts` |
| Navbar of one page | `handle` of its route in `src/router/routes.tsx` (`navbarTheme`, `scrollThreshold`, `menuThreshold`) |
| Addresses the website may load from | `contentPolicy` in `server/server.mjs` |

Texts, menus, images, forms, search details and redirects are changed in the admin panel, not in the code.

## Built-in footage

`npm run encode:hero` makes the fallback hero from `media-src/hero-source.mov`. `npm run encode:scrub -- <video>` makes the
About page frames. The original footage of the current frames is not in the repository. Files in `public/video/` are
cached for 30 days: use a new file name when replacing one.

## When something is wrong

| Sign | Look at |
| --- | --- |
| Videos stay at "Processing" | Is the worker running? See its log. After a crash, jobs are picked up again by themselves |
| A video failed | The message in the media library. Retry it there; shorten it if it exceeds the limits |
| The website shows old content and forms ask to email | The API is not reachable from the browser: check `/health`, and that `VITE_API_URL` was right when the image was built |
| Browser console: "Refused to connect" or "Refused to load" | `PUBLIC_API_URL` or `MEDIA_URL` of the website server, or `NEXT_PUBLIC_MEDIA_URL` in the admin build |
| Sign-in works but the next page asks again | Admin panel and API are on different parent domains, or not on https |
| Every visitor gets "Too many attempts" | `TF_TRUSTED_PROXIES` is too low |
| The API does not start | Its log names each unsafe or missing setting |
| Unknown pages answer 200 | `API_URL` is missing on the website server, or the API answers slower than 2 seconds |
| No enquiry emails | `TF_SMTP_HOST`, `TF_MAIL_FROM` and `TF_ENQUIRY_RECIPIENTS` must all be set on the worker and the API. Enquiries are stored either way |
