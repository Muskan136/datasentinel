import base64, hashlib, hmac, os
from datetime import datetime as _dt
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session
from . import config
from .db import get_db
from .models import ApiKey, User

_bearer = HTTPBearer(auto_error=False)
ROLES = ("admin", "engineer", "viewer")


def hash_password(pw: str) -> str:
    salt = os.urandom(16)
    h = hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1)
    return base64.b64encode(salt + h).decode()


def verify_password(pw: str, stored: str) -> bool:
    raw = base64.b64decode(stored.encode())
    salt, h = raw[:16], raw[16:]
    return hmac.compare_digest(h, hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1))


def hash_key(k: str) -> str:
    return hashlib.sha256(k.encode()).hexdigest()


def make_token(user: User) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=config.TOKEN_MINUTES)
    return jwt.encode({"sub": str(user.id), "role": user.role, "exp": exp}, config.SECRET_KEY, algorithm="HS256")


def current_user(cred: HTTPAuthorizationCredentials | None = Depends(_bearer), db: Session = Depends(get_db)) -> User:
    if cred is None:
        raise HTTPException(401, "Not authenticated")
    if cred.credentials.startswith("ds_"):                      # long-lived API key (for the SDK / pipelines)
        key = db.scalar(select(ApiKey).where(ApiKey.key_hash == hash_key(cred.credentials)))
        user = db.get(User, key.user_id) if key else None
        if not key or not user:
            raise HTTPException(401, "Invalid API key")
        key.last_used_at = _dt.now(timezone.utc)
        db.commit()
        return user
    try:
        data = jwt.decode(cred.credentials, config.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")
    user = db.get(User, int(data["sub"]))
    if not user:
        raise HTTPException(401, "User no longer exists")
    return user


def require_role(*allowed: str):
    def dep(user: User = Depends(current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(403, f"Requires role: {', '.join(allowed)}")
        return user
    return dep
