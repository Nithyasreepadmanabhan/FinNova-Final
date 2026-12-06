from flask import current_app
from sqlalchemy import text
from sqlalchemy.schema import CreateSchema

from app import create_app, db


def init_database():
    """Create missing tables without resetting existing data."""
    schema = current_app.config.get("SUPABASE_SCHEMA")
    with db.engine.begin() as connection:
        if schema:
            connection.execute(
                text("SELECT pg_advisory_xact_lock(hashtext(:name))"),
                {"name": f"{schema}:init-db"},
            )
            connection.execute(CreateSchema(schema, if_not_exists=True))
        db.metadata.create_all(connection)


if __name__ == "__main__":
    app = create_app(start_scheduler=False)
    with app.app_context():
        init_database()
    print("FinNova database is ready.")
