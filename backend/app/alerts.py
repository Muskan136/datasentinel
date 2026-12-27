import ipaddress, json, logging, os, socket, urllib.error, urllib.request
from urllib.parse import urlparse

log = logging.getLogger("datasentinel.alerts")


def _resolve(host: str) -> set[str]:
    return {ai[4][0] for ai in socket.getaddrinfo(host, None)}


def check_webhook_url(url: str) -> str:
    """Only public http(s) endpoints are allowed, so a webhook can't be used to reach internal services (SSRF)."""
    u = urlparse(url)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("Webhook must be an http or https URL")
    try:
        addrs = _resolve(u.hostname)
    except OSError:
        raise ValueError("Webhook host could not be resolved")
    for a in addrs:
        if not ipaddress.ip_address(a.split("%")[0]).is_global:
            raise ValueError("Webhook must point to a public internet address")
    return url


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):           # a redirect could point at an internal address
        return None


def send_webhook(url: str | None, text: str) -> bool:
    """Slack-compatible incoming webhook. Never raises: alerting must not break ingestion."""
    url = url or os.getenv("ALERT_WEBHOOK_URL")
    if not url:
        return False
    try:
        check_webhook_url(url)
        req = urllib.request.Request(url, data=json.dumps({"text": text}).encode(), headers={"content-type": "application/json"})
        urllib.request.build_opener(_NoRedirect).open(req, timeout=5).read()   # nosec B310 - scheme and address validated above
        return True
    except (ValueError, OSError, urllib.error.URLError) as e:
        log.warning("webhook not sent: %s", e)
        return False
