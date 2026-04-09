"""
SQLite persistence for InstruNet.

Stores:
- Users + password hashes
- Bearer tokens (simple sessions)
- Prediction history per user
"""

from __future__ import annotations

import json
import os
import secrets
import sqlite3
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException

from app.core.security import hash_password, verify_password, new_token


def _default_db_path() -> str:
    # backend/app/core/db.py -> backend/app/core -> backend/app -> backend
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    return os.path.join(backend_dir, "instrunet.db")


DB_PATH = os.environ.get("INSTRUNET_DB_PATH") or _default_db_path()


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_db() -> None:
    d = os.path.dirname(DB_PATH)
    if d:
        os.makedirs(d, exist_ok=True)
    conn = connect()
    try:
        # Base tables
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              username TEXT UNIQUE NOT NULL,
              email TEXT,
              google_sub TEXT,
              pw_salt TEXT NOT NULL,
              pw_hash TEXT NOT NULL,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tokens (
              token TEXT PRIMARY KEY,
              user_id INTEGER NOT NULL,
              created_at TEXT NOT NULL,
              last_used_at TEXT NOT NULL,
              FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS predictions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              created_at TEXT NOT NULL,
              kind TEXT NOT NULL,
              filename TEXT NOT NULL,
              threshold REAL,
              status TEXT,
              top_instrument TEXT,
              top_confidence REAL,
              instruments_json TEXT,
              confidences_json TEXT,
              raw_json TEXT,
              FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS password_resets (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              token_hash TEXT UNIQUE NOT NULL,
              expires_at TEXT NOT NULL,
              used_at TEXT,
              created_at TEXT NOT NULL,
              FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )

        # Light migration for older DBs (add missing columns)
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(users);").fetchall()}
        if "email" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN email TEXT;")
        if "google_sub" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN google_sub TEXT;")

        # Indexes
        conn.execute("CREATE INDEX IF NOT EXISTS idx_predictions_user_time ON predictions(user_id, created_at DESC);")
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(lower(email)) WHERE email IS NOT NULL;"
        )
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL;"
        )
        conn.commit()
    finally:
        conn.close()


def _now() -> str:
    return datetime.utcnow().isoformat()


def create_user(username: str, password: str) -> Dict[str, Any]:
    u = (username or "").strip()
    if len(u) < 3 or len(u) > 32:
        raise HTTPException(status_code=400, detail="Username must be 3-32 characters.")
    if any(ch.isspace() for ch in u):
        raise HTTPException(status_code=400, detail="Username cannot contain spaces.")
    if len(password or "") < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    salt, pw_hash = hash_password(password)

    conn = connect()
    try:
        try:
            cur = conn.execute(
                "INSERT INTO users(username, email, google_sub, pw_salt, pw_hash, created_at) VALUES(?,?,?,?,?,?)",
                (u, None, None, salt, pw_hash, _now()),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="That username is already taken.")
        return {"id": int(cur.lastrowid), "username": u}
    finally:
        conn.close()


def create_user_with_email(username: str, email: str, password: str) -> Dict[str, Any]:
    u = (username or "").strip()
    e = (email or "").strip().lower()
    if len(u) < 3 or len(u) > 32:
        raise HTTPException(status_code=400, detail="Username must be 3-32 characters.")
    if any(ch.isspace() for ch in u):
        raise HTTPException(status_code=400, detail="Username cannot contain spaces.")
    if "@" not in e or "." not in e.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please provide a valid email.")
    if len(password or "") < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    salt, pw_hash = hash_password(password)
    conn = connect()
    try:
        try:
            cur = conn.execute(
                "INSERT INTO users(username, email, google_sub, pw_salt, pw_hash, created_at) VALUES(?,?,?,?,?,?)",
                (u, e, None, salt, pw_hash, _now()),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="That username or email is already taken.")
        return {"id": int(cur.lastrowid), "username": u, "email": e}
    finally:
        conn.close()

def create_google_user(*, username: str, email: str, google_sub: str) -> Dict[str, Any]:
    u = (username or "").strip()
    e = (email or "").strip().lower()
    sub = (google_sub or "").strip()
    if not sub:
        raise HTTPException(status_code=400, detail="Missing Google subject.")
    if "@" not in e or "." not in e.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please provide a valid email.")
    if len(u) < 3 or len(u) > 32:
        raise HTTPException(status_code=400, detail="Username must be 3-32 characters.")

    # Set an unusable random password; user signs in via Google.
    salt, pw_hash = hash_password(new_token())
    conn = connect()
    try:
        try:
            cur = conn.execute(
                "INSERT INTO users(username, email, google_sub, pw_salt, pw_hash, created_at) VALUES(?,?,?,?,?,?)",
                (u, e, sub, salt, pw_hash, _now()),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="That username or email is already taken.")
        return {"id": int(cur.lastrowid), "username": u, "email": e, "google_sub": sub}
    finally:
        conn.close()


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    e = (email or "").strip().lower()
    if not e:
        return None
    conn = connect()
    try:
        row = conn.execute("SELECT id, username, email, google_sub FROM users WHERE lower(email)=lower(?)", (e,)).fetchone()
        if not row:
            return None
        return {"id": int(row["id"]), "username": str(row["username"]), "email": row["email"], "google_sub": row["google_sub"]}
    finally:
        conn.close()


def get_user_by_google_sub(google_sub: str) -> Optional[Dict[str, Any]]:
    sub = (google_sub or "").strip()
    if not sub:
        return None
    conn = connect()
    try:
        row = conn.execute("SELECT id, username, email, google_sub FROM users WHERE google_sub=?", (sub,)).fetchone()
        if not row:
            return None
        return {"id": int(row["id"]), "username": str(row["username"]), "email": row["email"], "google_sub": row["google_sub"]}
    finally:
        conn.close()


def attach_google_sub(*, user_id: int, google_sub: str) -> None:
    conn = connect()
    try:
        conn.execute("UPDATE users SET google_sub=? WHERE id=?", (google_sub, int(user_id)))
        conn.commit()
    finally:
        conn.close()


def update_password(*, user_id: int, new_password: str) -> None:
    if len(new_password or "") < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
    salt, pw_hash = hash_password(new_password)
    conn = connect()
    try:
        conn.execute("UPDATE users SET pw_salt=?, pw_hash=? WHERE id=?", (salt, pw_hash, int(user_id)))
        conn.commit()
    finally:
        conn.close()


def create_password_reset(*, user_id: int, token_hash: str, expires_at: str) -> None:
    conn = connect()
    try:
        conn.execute(
            "INSERT INTO password_resets(user_id, token_hash, expires_at, used_at, created_at) VALUES(?,?,?,?,?)",
            (int(user_id), token_hash, expires_at, None, _now()),
        )
        conn.commit()
    finally:
        conn.close()


def consume_password_reset(*, token_hash: str) -> Optional[int]:
    conn = connect()
    try:
        row = conn.execute(
            "SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash=?",
            (token_hash,),
        ).fetchone()
        if not row:
            return None
        if row["used_at"]:
            return None
        # ISO timestamps compare lexicographically when same format
        if str(row["expires_at"]) < _now():
            return None
        conn.execute("UPDATE password_resets SET used_at=? WHERE id=?", (_now(), int(row["id"])))
        conn.commit()
        return int(row["user_id"])
    finally:
        conn.close()


def ensure_unique_username(base: str) -> str:
    base = (base or "user").strip()
    base = "".join(ch for ch in base if ch.isalnum() or ch in ("_", "-")).strip("_-") or "user"
    base = base[:24]
    conn = connect()
    try:
        for i in range(0, 2000):
            candidate = base if i == 0 else f"{base}{i}"
            row = conn.execute("SELECT 1 FROM users WHERE lower(username)=lower(?)", (candidate,)).fetchone()
            if not row:
                return candidate
        return f"{base}{secrets.randbelow(10_000)}"
    finally:
        conn.close()

def verify_login(username: str, password: str) -> Dict[str, Any]:
    u = (username or "").strip()
    conn = connect()
    try:
        row = conn.execute("SELECT id, username, pw_salt, pw_hash FROM users WHERE lower(username)=lower(?)", (u,)).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Incorrect username or password.")
        if not verify_password(password or "", row["pw_salt"], row["pw_hash"]):
            raise HTTPException(status_code=401, detail="Incorrect username or password.")
        return {"id": int(row["id"]), "username": str(row["username"])}
    finally:
        conn.close()


def issue_token(user_id: int) -> str:
    token = new_token()
    now = _now()
    conn = connect()
    try:
        conn.execute(
            "INSERT INTO tokens(token, user_id, created_at, last_used_at) VALUES(?,?,?,?)",
            (token, user_id, now, now),
        )
        conn.commit()
        return token
    finally:
        conn.close()


def revoke_token(token: str) -> None:
    conn = connect()
    try:
        conn.execute("DELETE FROM tokens WHERE token=?", (token,))
        conn.commit()
    finally:
        conn.close()


def get_user_by_token(token: str) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    conn = connect()
    try:
        row = conn.execute(
            """
            SELECT u.id as id, u.username as username, u.email as email
            FROM tokens t
            JOIN users u ON u.id=t.user_id
            WHERE t.token=?
            """,
            (token,),
        ).fetchone()
        if not row:
            return None
        conn.execute("UPDATE tokens SET last_used_at=? WHERE token=?", (_now(), token))
        conn.commit()
        return {"id": int(row["id"]), "username": str(row["username"]), "email": row["email"]}
    finally:
        conn.close()


def save_prediction(
    *,
    user_id: int,
    kind: str,
    filename: str,
    threshold: Optional[float],
    raw: Dict[str, Any],
) -> None:
    instruments = raw.get("instruments") or []
    confidences = raw.get("confidences") or []
    top_instrument = raw.get("top_instrument")
    top_confidence = raw.get("top_confidence")
    status = raw.get("status") or "success"

    conn = connect()
    try:
        conn.execute(
            """
            INSERT INTO predictions(
              user_id, created_at, kind, filename, threshold,
              status, top_instrument, top_confidence,
              instruments_json, confidences_json, raw_json
            )
            VALUES(?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                int(user_id),
                raw.get("timestamp") or _now(),
                str(kind or "unknown"),
                str(filename or "-"),
                float(threshold) if threshold is not None else None,
                str(status),
                str(top_instrument) if top_instrument is not None else None,
                float(top_confidence) if top_confidence is not None else None,
                json.dumps(instruments),
                json.dumps(confidences),
                json.dumps(raw),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def list_predictions(
    *,
    user_id: int,
    limit: int = 50,
    offset: int = 0,
    q: str = "",
    sort: str = "time_desc",
) -> List[Dict[str, Any]]:
    limit = max(1, min(200, int(limit)))
    offset = max(0, int(offset))
    q = (q or "").strip().lower()

    order_by = "created_at DESC"
    if sort == "time_asc":
        order_by = "created_at ASC"
    elif sort == "conf_desc":
        order_by = "COALESCE(top_confidence, 0) DESC, created_at DESC"
    elif sort == "conf_asc":
        order_by = "COALESCE(top_confidence, 0) ASC, created_at DESC"

    where = "user_id=?"
    params: List[Any] = [int(user_id)]
    if q:
        where += " AND (lower(filename) LIKE ? OR lower(COALESCE(top_instrument,'')) LIKE ?)"
        like = f"%{q}%"
        params.extend([like, like])

    conn = connect()
    try:
        rows = conn.execute(
            f"""
            SELECT id, created_at, kind, filename, threshold, status,
                   top_instrument, top_confidence,
                   instruments_json, confidences_json
            FROM predictions
            WHERE {where}
            ORDER BY {order_by}
            LIMIT ? OFFSET ?
            """,
            (*params, limit, offset),
        ).fetchall()

        out: List[Dict[str, Any]] = []
        for r in rows:
            instruments = json.loads(r["instruments_json"] or "[]")
            confidences = json.loads(r["confidences_json"] or "[]")
            out.append(
                {
                    "id": int(r["id"]),
                    "timestamp": str(r["created_at"]),
                    "kind": str(r["kind"]),
                    "file": str(r["filename"]),
                    "threshold": r["threshold"],
                    "status": str(r["status"] or "success"),
                    "top_instrument": r["top_instrument"],
                    "top_confidence": r["top_confidence"],
                    "instruments": instruments,
                    "confidences": confidences,
                }
            )
        return out
    finally:
        conn.close()


def clear_predictions(*, user_id: int) -> int:
    conn = connect()
    try:
        cur = conn.execute("DELETE FROM predictions WHERE user_id=?", (int(user_id),))
        conn.commit()
        return int(cur.rowcount or 0)
    finally:
        conn.close()
