"""Small in-memory sliding-window rate limiter (per client IP and route). Good for one server instance."""
import collections, time
from fastapi import HTTPException, Request


class Limiter:
    def __init__(self):
        self.enabled = True
        self.hits: dict[tuple[str, str], collections.deque] = collections.defaultdict(collections.deque)

    def check(self, request: Request, name: str, limit: int, per: int):
        if not self.enabled:
            return
        fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()      # Render/Vercel put the client IP here
        ip = fwd or (request.client.host if request.client else "unknown")
        now, q = time.monotonic(), self.hits[(name, ip)]
        while q and now - q[0] > per:
            q.popleft()
        if len(q) >= limit:
            wait = int(per - (now - q[0])) + 1
            raise HTTPException(429, f"Too many requests. Try again in {wait} seconds.", headers={"Retry-After": str(wait)})
        q.append(now)
        if len(self.hits) > 5000:                       # drop idle keys so memory stays bounded
            for k in [k for k, v in self.hits.items() if not v]:
                del self.hits[k]


limiter = Limiter()


def limit(name: str, n: int, per: int = 60):
    def dep(request: Request):
        limiter.check(request, name, n, per)
    return dep
