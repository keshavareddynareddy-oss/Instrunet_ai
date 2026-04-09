"""
Security utilities for InstruNet Backend.

Uses:
- PBKDF2-HMAC-SHA256 password hashing (stdlib)
- Random bearer tokens stored in SQLite (see app.core.db)
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Tuple


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_password(password: str) -> Tuple[str, str]:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", (password or "").encode("utf-8"), bytes.fromhex(salt), 200_000)
    return salt, dk.hex()


def verify_password(password: str, salt_hex: str, expected_hash_hex: str) -> bool:
    try:
        salt = bytes.fromhex(salt_hex or "")
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", (password or "").encode("utf-8"), salt, 200_000).hex()
    return hmac.compare_digest(dk, expected_hash_hex or "")

