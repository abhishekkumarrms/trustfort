# Security

## What is in place

| Area | Measure |
| --- | --- |
| Passwords | Argon2id hashes, at least 12 characters. New users and users given a new password must choose their own at next sign-in |
| Accounts | No default or built-in account. The first Super Admin is created with a command; the last active one cannot be removed |
| Sessions | Random tokens, stored only as SHA-256 hashes. Cookie is `__Host-`, HttpOnly, Secure, SameSite=Lax. Ends after 8 hours idle or 7 days, and at once when access is removed or the password is reset by an administrator |
| CSRF | A token tied to the session is required for every change, besides SameSite |
| Permissions | Checked by the API on every request. Nobody can assign more access than they have, or change the account of someone with more access. Only a Super Admin changes roles |
| Rate limits | Sign-in and contact forms, stored in the database so they hold across several API tasks |
| CORS | The admin API answers only the admin panel's address, with cookies. Public content is readable by any website, without cookies |
| Input | Every field is checked for type and length. Queries are parameterised. Article text is cleaned to a short list of HTML tags |
| Uploads | Real file type is checked, not only the name. Image, video, document and request sizes are limited. SVG files are rebuilt from allowed elements. Location data is removed from web images |
| Private files | CVs, enquiry files, documents and originals are in the private store and reach only signed-in users with permission, through the API |
| Headers | Content Security Policy on website, admin panel and API; HSTS, nosniff, referrer policy and framing limits |
| Errors | One JSON shape without internal details. API documentation is off in production |
| Start-up checks | With `staging` or `production`, the API refuses to start with a weak signing key, plain http addresses or incomplete storage settings |
| Containers | Run as an unprivileged user. Local settings files are kept out of the images |
| Activity log | Sign-ins, changes, publishing, user and permission changes |

## Roles

Super Admin, Administrator, Editor, Marketing, Author and Enquiry Manager. A Super Admin sets what each may do under
**Users, Roles**. Super Admin always has every permission. Give each person their own account.

## Limits to know about

- **Uploaded images and videos are public.** The finished web versions have addresses that cannot be guessed, but anyone
  with the address can open them, even when the file is only used in a draft. Do not upload confidential images.
- **No virus scan.** Files sent by visitors have a checked type, but are not scanned. Scan CVs and documents before
  opening them, or add Amazon GuardDuty Malware Protection to the private bucket.
- **No two-factor sign-in.** Limit the admin address with AWS WAF, a VPN or an identity-aware proxy if you need more.
- **No automatic deletion of enquiries.** They contain personal data. Agree on a retention time and delete old ones.
- **The admin panel's Content Security Policy allows inline scripts,** which Next.js needs for its page data.
- **Pillow 13.0.0 has an open advisory** (CVE-2026-137940) in its ImageMath module, with no fixed release as of
  23 December 2026. This application does not use that module. Update Pillow when a fix is released.

## If something happens

1. **Account at risk:** Users, open the person, Remove access. This ends their sessions at once.
2. **`TF_SECRET_KEY` exposed:** set a new value and restart the API. Only open preview links stop working.
3. **Database password exposed:** change it in RDS and in Secrets Manager, then start new API and worker tasks.
4. **To sign everybody out:** `DELETE FROM user_sessions;`
5. Read the activity log in the admin panel, and the load balancer and CloudWatch logs.

## Regular checks

Monthly: `npm audit` in the repository root, `admin/` and `e2e/`; `uvx pip-audit` for the backend; ECR scan results. Rebuild
the images at least monthly to receive system updates, also for FFmpeg.
