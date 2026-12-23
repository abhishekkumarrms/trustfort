import base64
import hashlib
import hmac
import json
import secrets
import time

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from .config import get_settings

_hasher = PasswordHasher()
# verified when an email is unknown, so both cases take the same time
_DUMMY_HASH = _hasher.hash(secrets.token_hex(16))

MIN_PASSWORD = 12


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerificationError, InvalidHashError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _sign(payload: bytes) -> str:
    key = get_settings().secret_key.get_secret_value().encode()
    return hmac.new(key, b"preview:" + payload, hashlib.sha256).hexdigest()


def make_preview_token(user_id: str, seconds: int = 3600) -> str:
    raw = json.dumps({"u": user_id, "exp": int(time.time()) + seconds}).encode()
    payload = base64.urlsafe_b64encode(raw).rstrip(b"=")
    return f"{payload.decode()}.{_sign(payload)}"


def valid_preview_token(token: str) -> bool:
    payload, _, signature = token.partition(".")
    if not signature or not hmac.compare_digest(_sign(payload.encode()).encode(), signature.encode()):
        return False
    data = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    return data["exp"] > time.time()
