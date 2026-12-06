import os

from app import create_app

app = create_app(start_scheduler=os.environ.get("VERCEL") != "1")

if __name__ == "__main__":
    from init_db import init_database

    with app.app_context():
        init_database()
    app.run(port=5000)
