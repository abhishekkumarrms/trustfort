"""Files live in two places: private (originals, documents, applications) and public (web versions)."""

import shutil
from collections.abc import Iterator
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from ..core.config import get_settings

CACHE_FOREVER = "public, max-age=31536000, immutable"


class Storage(Protocol):
    def put(self, key: str, source: Path, mime: str, public: bool) -> None: ...
    def delete(self, key: str, public: bool) -> None: ...
    def stream(self, key: str, public: bool = False) -> Iterator[bytes]: ...
    def fetch(self, key: str, target: Path, public: bool = False) -> None: ...


class LocalStorage:
    def __init__(self, root: Path):
        self.root = root
        for name in ("public", "private"):
            (root / name).mkdir(parents=True, exist_ok=True)

    def _path(self, key: str, public: bool) -> Path:
        base = (self.root / ("public" if public else "private")).resolve()
        path = (base / key).resolve()
        if not path.is_relative_to(base):
            raise ValueError("Invalid storage key")
        return path

    def put(self, key, source, mime, public):
        target = self._path(key, public)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)

    def delete(self, key, public):
        path = self._path(key, public)
        path.unlink(missing_ok=True)
        if path.parent.exists() and not any(path.parent.iterdir()):
            path.parent.rmdir()

    def stream(self, key, public=False):
        with self._path(key, public).open("rb") as file:
            while chunk := file.read(1 << 18):
                yield chunk

    def fetch(self, key, target, public=False):
        shutil.copyfile(self._path(key, public), target)


class S3Storage:
    """Amazon S3, or any S3 compatible store.

    Without keys, boto3 finds credentials itself: the ECS task role or EC2 instance role on AWS.
    """

    def __init__(self):
        import boto3
        from botocore.config import Config

        s = get_settings()
        self.private, self.public = s.s3_private_bucket, s.s3_public_bucket
        self.client = boto3.client(
            "s3",
            endpoint_url=s.s3_endpoint_url or None,
            region_name=s.s3_region or None,
            aws_access_key_id=s.s3_access_key_id or None,
            aws_secret_access_key=s.s3_secret_access_key.get_secret_value() or None,
            config=Config(retries={"max_attempts": 4, "mode": "standard"}),
        )

    def _bucket(self, public: bool) -> str:
        return self.public if public else self.private

    def put(self, key, source, mime, public):
        extra = {"ContentType": mime}
        if public:
            extra["CacheControl"] = CACHE_FOREVER
        self.client.upload_file(str(source), self._bucket(public), key, ExtraArgs=extra)

    def delete(self, key, public):
        self.client.delete_object(Bucket=self._bucket(public), Key=key)

    def stream(self, key, public=False):
        body = self.client.get_object(Bucket=self._bucket(public), Key=key)["Body"]
        yield from body.iter_chunks(1 << 18)

    def fetch(self, key, target, public=False):
        self.client.download_file(self._bucket(public), key, str(target))


@lru_cache
def get_storage() -> Storage:
    s = get_settings()
    return S3Storage() if s.storage == "s3" else LocalStorage(s.local_storage_dir)
