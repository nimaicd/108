"""JWT auth utilities for Living Memory."""
import os
import re
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException, Request, Response
from typing import Optional, Dict, Any

JWT_ALGORITHM = "HS256"
ACCESS_TTL_MIN = 60 * 24 * 14  # 2 weeks for a public archive (low-friction)
REFRESH_TTL_DAYS = 60

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TTL_MIN),
        "type": "access",
    }
    return jwt.encode(payload, jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TTL_DAYS),
        "type": "refresh",
    }
    return jwt.encode(payload, jwt_secret(), algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access: str, refresh: str):
    common = dict(httponly=True, samesite="lax", secure=True, path="/")
    response.set_cookie("access_token", access, max_age=ACCESS_TTL_MIN * 60, **common)
    response.set_cookie("refresh_token", refresh, max_age=REFRESH_TTL_DAYS * 86400, **common)


def clear_auth_cookies(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")


def _read_token(request: Request) -> Optional[str]:
    token = request.cookies.get("access_token")
    if token:
        return token
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:]
    return None


async def _user_from_token(token: str, db) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            return None
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        return user
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None


def make_get_current_user(db):
    async def _dep(request: Request) -> Dict[str, Any]:
        tok = _read_token(request)
        if not tok:
            raise HTTPException(401, "Not authenticated")
        u = await _user_from_token(tok, db)
        if not u:
            raise HTTPException(401, "Invalid or expired token")
        return u
    return _dep


def make_get_optional_user(db):
    async def _dep(request: Request) -> Optional[Dict[str, Any]]:
        tok = _read_token(request)
        if not tok:
            return None
        return await _user_from_token(tok, db)
    return _dep


def is_valid_email(email: str) -> bool:
    return bool(EMAIL_RE.match(email or ""))
