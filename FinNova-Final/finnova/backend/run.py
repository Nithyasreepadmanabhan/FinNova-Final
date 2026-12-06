from app import create_app
from init_db import init_database

app = create_app()

if __name__ == "__main__":
    with app.app_context():
        init_database()
    app.run(port=5000)
