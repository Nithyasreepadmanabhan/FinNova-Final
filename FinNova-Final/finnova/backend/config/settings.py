import os
from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

load_dotenv()

SUPABASE_SCHEMA = "finnova"


def database_config():
    supabase_url = os.environ.get("SUPABASE_DB_URL", "").strip()
    if not supabase_url:
        database_url = os.environ.get("DATABASE_URL", "").strip()
        if not database_url:
            raise RuntimeError("Set SUPABASE_DB_URL or a local DATABASE_URL.")
        return {"SQLALCHEMY_DATABASE_URI": database_url}

    try:
        url = make_url(supabase_url)
    except (ArgumentError, ValueError):
        raise RuntimeError("SUPABASE_DB_URL must be a PostgreSQL connection URI.") from None

    if url.drivername not in {"postgres", "postgresql", "postgresql+psycopg2"} or not url.host:
        raise RuntimeError("SUPABASE_DB_URL must be a PostgreSQL connection URI.")

    sslmode = url.query.get("sslmode")
    if sslmode not in {"require", "verify-ca", "verify-full"}:
        url = url.update_query_dict({"sslmode": "require"})

    return {
        "SQLALCHEMY_DATABASE_URI": url.set(drivername="postgresql+psycopg2"),
        "SQLALCHEMY_ENGINE_OPTIONS": {
            "pool_pre_ping": True,
            "execution_options": {"schema_translate_map": {None: SUPABASE_SCHEMA}},
        },
        "SUPABASE_SCHEMA": SUPABASE_SCHEMA,
    }


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "dev-jwt-secret")
    JWT_ACCESS_TOKEN_EXPIRES = 86400  # 24 hours
    FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")

class DevelopmentConfig(Config):
    DEBUG = True

class ProductionConfig(Config):
    DEBUG = False

config = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "default": DevelopmentConfig,
}
