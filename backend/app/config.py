import hashlib, logging, os

log = logging.getLogger("datasentinel")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./datasentinel.db")
_DEV_KEY = "dev-only-change-me-use-a-long-random-value-in-production"
SECRET_KEY = os.getenv("SECRET_KEY", _DEV_KEY)
if SECRET_KEY == _DEV_KEY and not DATABASE_URL.startswith("sqlite"):
    # A public default key would let anyone forge login tokens. Derive a private one from the database credentials
    # instead (stable across restarts, unknown to outsiders) and tell the operator to set a real SECRET_KEY.
    SECRET_KEY = hashlib.sha256(("datasentinel|" + DATABASE_URL).encode()).hexdigest()
    log.warning("SECRET_KEY is not set; using a key derived from DATABASE_URL. Set SECRET_KEY to a random 32+ character value.")
TOKEN_MINUTES = int(os.getenv("TOKEN_MINUTES", "480"))
MAX_ROWS_PER_BATCH = int(os.getenv("MAX_ROWS_PER_BATCH", "50000"))
MAX_BODY_BYTES = int(os.getenv("MAX_BODY_BYTES", str(12 * 1024 * 1024)))
AUTO_RESOLVE_AFTER = int(os.getenv("AUTO_RESOLVE_AFTER", "3"))   # consecutive clean batches that close open incidents
MIN_REFERENCE_ROWS = int(os.getenv("MIN_REFERENCE_ROWS", "100"))   # a drift reference built from fewer rows is too noisy to trust
