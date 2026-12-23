# Database

PostgreSQL 15 or newer; developed and tested on 17. The schema is managed by Alembic in `backend/migrations`.

## Tables

| Area | Tables |
| --- | --- |
| Pages and settings | `pages`, `page_sections`, `site_settings`, `navigation_menus`, `navigation_items`, `redirects` |
| Website content | `services`, `service_related_work`, `projects`, `project_media`, `project_services`, `clients`, `testimonials` |
| Articles | `articles`, `article_tags`, `categories`, `tags`, `authors` |
| Media | `media_assets`, `media_folders` |
| Forms and enquiries | `form_definitions`, `form_fields`, `form_revisions`, `form_submissions`, `submission_files`, `submission_notes` |
| History | `revisions` (pages, settings and content), `form_revisions`, `audit_logs` |
| People | `users`, `roles`, `permissions`, `role_permissions`, `user_sessions` |
| System | `jobs` (queue), `rate_events` (rate limits), `alembic_version` |

## Rules worth knowing

- Media in use cannot be deleted (`ON DELETE RESTRICT`). Replacing a file keeps its record, so every use follows.
- Deleting a form keeps its enquiries. Deleting a project removes only the link from related work.
- Removing a user is not offered: access is switched off instead, and history keeps their name.
- Deleting an enquiry removes its notes and files.
- `published` columns hold what visitors see. Never edit them by hand: publish in the admin panel, so that checks,
  history and the activity log are kept.
- Foreign keys on the busy paths are indexed. A few that are used only when deleting media or users are not, which is
  fine at this size.

## Migrations

```sh
cd backend
uv run alembic upgrade head                                  # apply
uv run alembic current                                       # where this database is
uv run alembic revision --autogenerate -m "what changed"     # after changing a model
uv run alembic check                                         # models and migrations agree
```

Review generated migrations before use. Each migration runs in one transaction, so a failed one leaves the database as
it was.

| Order | Migration | Content |
| --- | --- | --- |
| 1 | `20261219_initial_schema` | All base tables |
| 2 | `20261219_related_work_and_forms` | Related work items and editable forms. Converts existing related work and adds form snapshots to existing enquiries |

Take a snapshot before releasing a migration. Going back is safest by restoring that snapshot. `alembic downgrade`
exists, but going below migration 2 loses forms and the pictures of related work.

## Seed command

`python -m app.cli seed` adds roles and permissions, fills an empty database from `content/`, and on later releases adds
only new sections and forms. It never overwrites edited content.
