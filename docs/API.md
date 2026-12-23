# API

Base address: `https://api.<domain>/api/v1`. In development and staging, the full interactive reference is at `/docs`
and the machine-readable one at `/openapi.json`. Both are off in production.

## Conventions

- JSON in and out, except uploads and form submissions (`multipart/form-data`).
- Every error has one shape. `fields` maps field names to messages:

  ```json
  { "error": { "code": "invalid", "message": "Check the highlighted fields.", "fields": { "title": "Enter a title." } } }
  ```

- Status codes: 401 signed out, 403 no permission, 404 not found, 409 conflict (for example, someone else saved first),
  413 too large, 422 invalid, 429 too many attempts.
- Long lists take `page` and return `items`, `total`, `page` and `pages`.

## Public endpoints

No sign-in. Only published content. Responses carry an ETag, and any website may read them.

| Method and path | Returns |
| --- | --- |
| `GET /public/site` | Settings, menus and footer |
| `GET /public/homepage`, `GET /public/pages/{slug}` | Page sections in order |
| `GET /public/services`, `/public/services/{slug}` | Services with related work |
| `GET /public/projects`, `/public/projects/{slug}` | Projects |
| `GET /public/clients`, `/public/testimonials` | Clients, approved testimonials |
| `GET /public/articles?page=&category=&tag=`, `/public/articles/{slug}` | Articles |
| `GET /public/policies/{privacy or terms}` | Policies that have text |
| `GET /public/forms`, `/public/forms/{slug}` | Published contact forms |
| `POST /public/forms/{slug}/submit` | Stores an enquiry, answers 201 with a `reference` |
| `GET /public/meta?path=` | Title, description, status or redirect for a website path |
| `GET /public/redirects`, `/public/sitemap.xml`, `/public/robots.txt` | For the website server |

`X-Preview-Token` shows drafts. Tokens come from `POST /admin/auth/preview-token` and last one hour.
`POST /public/enquiries/{slug}` is the older address of the submit endpoint.

## Admin endpoints

These need the session cookie from `POST /admin/auth/login`. Every request that changes something also needs the
`X-CSRF-Token` header, whose value is returned by login and by `GET /admin/auth/me`. The permission is checked by the
API on every request.

| Path | Purpose | Permission |
| --- | --- | --- |
| `/admin/auth/…` | Sign in and out, own account, password, preview token | none or signed in |
| `/admin/dashboard` | Numbers and recent activity | signed in |
| `/admin/pages/…`, `/admin/homepage/…` | Sections, order, publishing, revisions | `pages.edit`, `pages.publish` |
| `/admin/services`, `/projects`, `/clients`, `/testimonials` | Content, order, publishing, revisions | `catalog.edit`, `catalog.publish` |
| `/admin/services/{id}/related-work`, `/admin/related-work` | Related work of a service | `catalog.edit`, `catalog.publish` |
| `/admin/articles` | Articles | `articles.write`, `articles.edit`, `articles.publish` |
| `/admin/categories`, `/tags`, `/authors` | Article groups and authors | `taxonomy.edit` |
| `/admin/media`, `/admin/hero/process` | Library, folders, upload, replace, video processing, originals | `media.upload`, `media.manage` |
| `/admin/forms` | Form builder, publishing, versions | `forms.edit`, `forms.publish` |
| `/admin/enquiries` | Enquiries, status, notes, private files | `enquiries.manage` |
| `/admin/settings`, `/navigation`, `/redirects` | Website settings | `settings.manage` |
| `/admin/users`, `/admin/roles` | People and permissions | `users.manage`; roles only by a Super Admin |
| `/admin/logs` | Activity log | `logs.view` |

## Status

`GET /health` (without `/api/v1`) answers 200 when the API and its database work.
