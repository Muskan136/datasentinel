import os
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./datasentinel.db")
SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-use-a-long-random-value-in-production")
TOKEN_MINUTES = int(os.getenv("TOKEN_MINUTES", "60"))
MAX_ROWS_PER_BATCH = int(os.getenv("MAX_ROWS_PER_BATCH", "50000"))
