# Backup and restore

Two things hold all data: the PostgreSQL database and the two S3 buckets. The images can be built again from source.

| What | How | Keep |
| --- | --- | --- |
| Database | RDS automated backups with point-in-time recovery | 7 to 35 days |
| Database, before each migration | Manual RDS snapshot | Until the release has proven itself |
| Database, outside RDS | Weekly `pg_dump` to a separate bucket or account | 3 months |
| Private and public buckets | S3 versioning; replication to another account for protection against account loss | 90 days of old versions |
| Secrets | A copy in the company's password manager | Always current |

The public bucket cannot be rebuilt automatically from the originals, so protect both.

## Dump by hand

```sh
pg_dump --format=custom --no-owner --file=trustfort-$(date +%F).dump "postgresql://USER@HOST:5432/trustfort?sslmode=require"
```

The address has no `+psycopg` here. Dumps contain personal data from enquiries: store them encrypted and delete them on
time.

## Restore

**RDS:** use "Restore to point in time" or restore a snapshot. Both create a new instance and leave the old one alone.
Test it, then change the host in the `trustfort/database-url` secret and start new API and worker tasks.

**From a dump,** always into a new, empty database:

```sh
createdb -h HOST -U USER trustfort_restored
pg_restore --no-owner --exit-on-error --dbname="postgresql://USER@HOST:5432/trustfort_restored" trustfort-DATE.dump
```

Run `alembic current` against it. If it shows an older version than the code, run `alembic upgrade head`.

**Files:** restore an earlier version of an object, or remove its delete marker, in the S3 console or with
`aws s3api list-object-versions`. Restore database and files to about the same time: a record whose file is missing shows
a broken image.

Changing `TF_SECRET_KEY` during a restore only ends open preview links. Users stay signed in and passwords keep working.

## Practise

Restore into a separate database every three months and write down how long it took. Compare the number of rows in
`articles`, `form_submissions` and `media_assets`, and open the website against the copy.
