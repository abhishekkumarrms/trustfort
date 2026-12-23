from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_prefix="TF_", extra="ignore")

    environment: Literal["development", "test", "staging", "production"] = "development"
    database_url: str = "postgresql+psycopg://trustfort:trustfort@127.0.0.1:5434/trustfort"
    # signs preview links; must be set outside development
    secret_key: SecretStr = SecretStr("development-only-secret")

    site_url: str = "http://localhost:5173"
    admin_url: str = "http://localhost:3100"
    api_url: str = "http://localhost:8100"
    # extra browser origins allowed to use the admin API, comma separated
    extra_admin_origins: str = ""

    content_dir: Path = REPO_DIR / "content"

    # ---- sessions ----
    session_idle_minutes: int = 8 * 60
    session_max_days: int = 7
    login_attempts: int = 8
    login_window_minutes: int = 15
    # number of reverse proxies in front of the API that append to X-Forwarded-For
    trusted_proxies: int = 0

    # ---- storage ----
    storage: Literal["local", "s3"] = "local"
    local_storage_dir: Path = BACKEND_DIR / "storage"
    # empty for Amazon S3; the address of any other S3 compatible store
    s3_endpoint_url: str = ""
    # empty uses AWS_REGION
    s3_region: str = ""
    # empty uses the IAM role of the task or instance
    s3_access_key_id: str = ""
    s3_secret_access_key: SecretStr = SecretStr("")
    s3_private_bucket: str = ""
    s3_public_bucket: str = ""
    # public address of the public bucket, e.g. https://media.trustfort.in
    public_media_url: str = ""

    # ---- uploads ----
    max_image_mb: int = 25
    max_video_mb: int = 400
    max_document_mb: int = 25
    max_video_seconds: int = 180
    carousel_max_images: int = 5

    # ---- video worker ----
    ffmpeg_threads: int = 4
    ffmpeg_timeout_seconds: int = 1800
    job_max_attempts: int = 3

    # ---- enquiries ----
    enquiry_file_mb: int = 10
    enquiry_max_files: int = 5
    enquiry_limit_per_hour: int = 6
    turnstile_secret: SecretStr = SecretStr("")

    # ---- email (optional) ----
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_starttls: bool = True
    mail_from: str = ""
    # where new enquiries are announced, comma separated
    enquiry_recipients: str = Field(default="")

    @property
    def secure_cookies(self) -> bool:
        return self.environment in ("staging", "production")

    @property
    def admin_origins(self) -> list[str]:
        extra = [o.strip() for o in self.extra_admin_origins.split(",") if o.strip()]
        return [self.admin_url.rstrip("/"), *extra]

    @property
    def media_base_url(self) -> str:
        return (self.public_media_url or f"{self.api_url}/media").rstrip("/")

    @model_validator(mode="after")
    def check_production(self):
        if self.environment not in ("staging", "production"):
            return self
        problems = []
        if len(self.secret_key.get_secret_value()) < 32 or "development" in self.secret_key.get_secret_value():
            problems.append("TF_SECRET_KEY must be a random value of at least 32 characters")
        for name in ("site_url", "admin_url", "api_url"):
            if not getattr(self, name).startswith("https://"):
                problems.append(f"TF_{name.upper()} must use https")
        if self.storage == "s3":
            for name in ("s3_private_bucket", "s3_public_bucket", "public_media_url"):
                if not getattr(self, name):
                    problems.append(f"TF_{name.upper()} is required when TF_STORAGE is s3")
            if self.s3_private_bucket == self.s3_public_bucket:
                problems.append("The private and public buckets must be different")
            if bool(self.s3_access_key_id) != bool(self.s3_secret_access_key.get_secret_value()):
                problems.append(
                    "Set both TF_S3_ACCESS_KEY_ID and TF_S3_SECRET_ACCESS_KEY, or neither to use an IAM role"
                )
        if problems:
            raise ValueError("; ".join(problems))
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
