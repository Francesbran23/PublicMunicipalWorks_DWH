import os
from contextlib import contextmanager

from flask_sqlalchemy import SQLAlchemy
from psycopg2.extras import RealDictCursor

db = SQLAlchemy()


def _resolve_database_url():
    """Usa la base indicada en DATABASE_URL o la instancia PostgreSQL local."""
    url = os.getenv(
        "DATABASE_URL",
        "postgresql://obras:obras_local@localhost:55432/obras_publicas",
    )
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)
    return url


def init_db(app):
    app.config["SQLALCHEMY_DATABASE_URI"] = _resolve_database_url()
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
        "pool_size": 10,
        "max_overflow": 2,
        "pool_recycle": 300,
        "pool_pre_ping": True,
    }
    db.init_app(app)


@contextmanager
def get_db():
    connection = db.engine.raw_connection()
    try:
        cursor = connection.cursor(cursor_factory=RealDictCursor)
        yield connection, cursor
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()
