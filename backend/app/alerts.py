import json, logging, os, urllib.request

log = logging.getLogger("datasentinel.alerts")


def send_webhook(url: str | None, text: str) -> bool:
    """Slack-compatible incoming webhook. Never raises: alerting must not break ingestion."""
    url = url or os.getenv("ALERT_WEBHOOK_URL")
    if not url:
        return False
    try:
        req = urllib.request.Request(url, data=json.dumps({"text": text}).encode(), headers={"content-type": "application/json"})
        urllib.request.urlopen(req, timeout=5).read()
        return True
    except Exception as e:  # noqa: BLE001
        log.warning("webhook failed: %s", e)
        return False
