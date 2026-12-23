# Deployment on AWS

This guide starts from an empty AWS account and uses only services in that account. The templates in `deploy/aws/` were
checked for correct format, and the images were run together in production mode on a local machine. They have not been
run in an AWS account, so do the first deployment in staging.

Replace the capital words in templates and commands (`ACCOUNT_ID`, `REGION`, `PRIVATE_BUCKET`, …) and `example.com`.

## Recommended setup

| Need | Service | Why |
| --- | --- | --- |
| Containers | **ECS on Fargate** | Four small services with no servers to patch. EC2 also runs these images, but patching, restarts and scaling become your work |
| Database | **RDS for PostgreSQL 17** | Backups and point-in-time recovery. `db.t4g.small` is enough to begin with; Multi-AZ for production |
| Files | **S3**, two buckets | One private, one read only by CloudFront |
| Media delivery | **CloudFront** | Serves the public bucket. Can also sit in front of the website |
| Entry point | **Application Load Balancer** | Routes by host name, ends HTTPS |
| Certificates | **ACM** | One in your region for the load balancer, one in `us-east-1` for CloudFront |
| Secrets | **Secrets Manager** | Database address and signing key |
| Logs and alarms | **CloudWatch** | All parts log to standard output |
| Images | **ECR** | Turn on scan on push |
| Email (optional) | **SES** through SMTP | Enquiry notifications |

| Service | Image | Port | Health check | Size to begin with | Copies |
| --- | --- | --- | --- | --- | --- |
| Website | `server/Dockerfile` | 8080 | `/healthz` | 0.25 vCPU, 0.5 GB | 2 |
| Admin panel | `admin/Dockerfile` | 3000 | `/login` | 0.25 vCPU, 0.5 GB | 1 |
| API | `backend/Dockerfile` | 8000 | `/health` | 0.5 vCPU, 1 GB | 2 |
| Worker | same as the API, command `python -m app.worker` | none | none | 2 vCPU, 4 GB | 1 |

## Addresses

`www.example.com` or `example.com` (website), `admin.example.com`, `api.example.com` and `media.example.com`.
The admin panel and the API must share the same parent domain, or browsers will not send the session cookie.

## 1. Network

A VPC with two public subnets (load balancer) and two private subnets (tasks and database). Tasks need outgoing access
for ECR, Secrets Manager and CloudWatch, through a NAT gateway or VPC endpoints. Add the free S3 gateway endpoint.

| Security group | Allows in |
| --- | --- |
| Load balancer | 80 and 443 from anywhere |
| Tasks | 8080, 3000 and 8000 from the load balancer |
| Database | 5432 from the tasks |

The database must not be publicly accessible. The website task also calls the API, by its public address in the
template.

## 2. Storage

```sh
aws s3api create-bucket --bucket PRIVATE_BUCKET --region REGION --create-bucket-configuration LocationConstraint=REGION
aws s3api create-bucket --bucket PUBLIC_BUCKET  --region REGION --create-bucket-configuration LocationConstraint=REGION
for b in PRIVATE_BUCKET PUBLIC_BUCKET; do
  aws s3api put-public-access-block --bucket $b --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-versioning --bucket $b --versioning-configuration Status=Enabled
done
```

In `us-east-1`, leave out `--create-bucket-configuration`. Add a lifecycle rule that removes old versions, for example
after 90 days, and one that cancels incomplete multipart uploads after 7.

Create a CloudFront distribution for `PUBLIC_BUCKET` with origin access control, the domain `media.example.com`, the
managed `CachingOptimized` policy and the managed `SecurityHeadersPolicy`. Then apply `policy-public-bucket.json` to
`PUBLIC_BUCKET`. **Never connect `PRIVATE_BUCKET` to CloudFront or make it public:** it holds CVs, company documents and
original files.

## 3. Database

Create an RDS PostgreSQL 17 instance in the private subnets with encryption, deletion protection and automated backups
(at least 7 days). Then create a database and a user for the application:

```sql
CREATE ROLE trustfort LOGIN PASSWORD '…';
CREATE DATABASE trustfort OWNER trustfort;
```

## 4. Secrets

| Secret | Value |
| --- | --- |
| `trustfort/database-url` | `postgresql+psycopg://trustfort:PASSWORD@HOST:5432/trustfort?sslmode=require` |
| `trustfort/secret-key` | `python -c "import secrets; print(secrets.token_urlsafe(48))"` |

Special characters in the password must be URL encoded. If used, also store `TF_SMTP_PASSWORD` and `TF_TURNSTILE_SECRET`
here and add them to `secrets` in both backend templates. Put the full ARNs, with their random ending, in the templates.

## 5. IAM roles

| Role | Used for | Policies |
| --- | --- | --- |
| `trustfort-execution` | Starting tasks | AWS managed `AmazonECSTaskExecutionRolePolicy`, and `policy-execution-role-secrets.json` |
| `trustfort-task` | The API and worker themselves | `policy-task-role.json` |

Both trust `ecs-tasks.amazonaws.com`. No access keys are needed: leave `TF_S3_ACCESS_KEY_ID`,
`TF_S3_SECRET_ACCESS_KEY` and `TF_S3_ENDPOINT_URL` unset.

## 6. Images

Addresses are built into the website and the admin panel, so build one set for each environment.

```sh
V=2026-12-23   # a new tag for every release
R=ACCOUNT_ID.dkr.ecr.REGION.amazonaws.com
aws ecr get-login-password --region REGION | docker login --username AWS --password-stdin $R

docker build --platform linux/amd64 -f backend/Dockerfile -t $R/trustfort-api:$V .
docker build --platform linux/amd64 -f server/Dockerfile \
  --build-arg VITE_API_URL=https://api.example.com --build-arg SITE_URL=https://www.example.com \
  -t $R/trustfort-website:$V .
docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_URL=https://api.example.com \
  --build-arg NEXT_PUBLIC_MEDIA_URL=https://media.example.com -t $R/trustfort-admin:$V admin

for n in api website admin; do docker push $R/trustfort-$n:$V; done
```

Create the three ECR repositories first (`trustfort-api`, `trustfort-website`, `trustfort-admin`).

## 7. Load balancer

- Listener 80 redirects to 443. Listener 443 uses the ACM certificate and routes by host name to three target groups
  (type `ip`) with the health checks above.
- Add a rule that redirects the second website address, for example `example.com` to `www.example.com`.
- Set the **idle timeout to 300 seconds**, so large uploads can finish. The images already keep connections open for
  slightly longer than that, which prevents occasional 502 answers. Do not set it higher.
- `TF_TRUSTED_PROXIES=1` matches one load balancer. If CloudFront or another proxy also sits in front of the API, use 2.
  Too high lets visitors avoid the rate limits; too low makes all visitors share one limit.
- AWS WAF with the managed common rules is a sensible addition. Exclude the media upload path from its body size rule.

## 8. First release

Create the log groups `/trustfort/api`, `/trustfort/worker`, `/trustfort/admin` and `/trustfort/website` with a
retention time, and an ECS cluster. Register the four task definitions:

```sh
for n in api worker admin website; do
  aws ecs register-task-definition --cli-input-json file://deploy/aws/task-$n.json
done
```

Then prepare the database with one-off tasks. The seed also stores the first images and encodes the homepage video, so
it takes a few minutes.

```sh
NET='awsvpcConfiguration={subnets=[SUBNET_A,SUBNET_B],securityGroups=[TASK_SG],assignPublicIp=DISABLED}'
run() { aws ecs run-task --cluster trustfort --launch-type FARGATE --task-definition trustfort-api \
  --network-configuration "$NET" --overrides "{\"containerOverrides\":[{\"name\":\"api\",\"command\":$1}]}"; }

run '["alembic","upgrade","head"]'
# wait until it has stopped with exit code 0, then
run '["python","-m","app.cli","seed"]'
```

Create the four services. Give the API service `--enable-execute-command`, then create the first administrator. The
password is typed in and not stored in any log:

```sh
aws ecs execute-command --cluster trustfort --task TASK_ID --container api --interactive \
  --command "python -m app.cli create-admin --email you@example.com --name 'Your Name'"
```

This needs the Session Manager plugin for the AWS CLI. Turn execute-command off again when it is not needed.

Point DNS at the load balancer and CloudFront, then check:

1. `curl https://api.example.com/health` answers `{"status":"ok"}`, and `/docs` answers 404.
2. `curl -I https://www.example.com/nothing` answers 404, and `/sitemap.xml` lists your own domain. If not, change the
   main web address in **Settings, SEO**.
3. Sign in to the admin panel, upload a photo and a short video, and wait until both are ready.
4. Publish a change and see it on the website after a reload.
5. Send one enquiry of each kind, with a file, and open it in the admin panel.
6. Open a file of the private bucket by its S3 address: it must be refused.

## Later releases

1. Take a database snapshot if the release has a migration.
2. Build and push images with a new tag.
3. Run `alembic upgrade head`, then `python -m app.cli seed`, as one-off tasks with the new image. Neither overwrites
   edited content.
4. Update the services in this order: API and worker, admin panel, website.

Turn on the ECS deployment circuit breaker with rollback, so a version that does not start is replaced automatically.

## Going back

- **Content:** open the item, then More, Published versions, Restore, Publish.
- **Website, admin panel, API or worker:** update the service to the previous task definition revision.
- **After a migration:** restore the snapshot taken before the release, as described in
  [Backup and restore](BACKUP_AND_RESTORE.md). Content changed since then is lost, so decide quickly.

## Logs and alarms

| Alarm | Suggested level |
| --- | --- |
| Load balancer 5xx answers | More than 5 in 5 minutes |
| Unhealthy targets | 1 for 5 minutes |
| Worker tasks running (Container Insights) | Below 1 for 5 minutes |
| RDS free storage, CPU, connections | Below 20 %, above 80 %, above 80 % |
| Log text `Worker error` or `failed` in `/trustfort/worker` | Any |

## Staging

Use a separate database, buckets, secrets and images. Set `TF_ENVIRONMENT=staging`, which has the same safety checks as
production but keeps `/docs` on. In **Settings, SEO**, turn off "Allow search engines".

## Other hosts

Any host that runs containers works with the same images. For an S3 compatible store other than Amazon S3, set
`TF_S3_ENDPOINT_URL` and both keys. If you use a different proxy, allow request bodies of 400 MB on the API address.
