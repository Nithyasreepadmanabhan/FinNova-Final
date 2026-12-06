from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
from flask_cors import CORS
import os

db = SQLAlchemy()
jwt = JWTManager()
bcrypt = Bcrypt()

def create_app(*, start_scheduler=True):
    app = Flask(__name__)

    default_env = "production" if os.environ.get("VERCEL") == "1" else "development"
    env = os.environ.get("FLASK_ENV", default_env)
    from config.settings import config, database_config
    app.config.from_object(config.get(env, config["default"]))
    app.config.update(database_config())

    # Extensions
    db.init_app(app)
    jwt.init_app(app)
    bcrypt.init_app(app)
    frontend_origins = [origin.strip() for origin in app.config["FRONTEND_URL"].split(",") if origin.strip()]
    CORS(app, resources={r"/api/*": {"origins": frontend_origins}}, supports_credentials=True)

    # Blueprints
    from routes.auth import auth_bp
    from routes.transactions import transactions_bp
    from routes.budgets import budgets_bp
    from routes.goals import goals_bp
    from routes.reports import reports_bp
    from routes.notifications import notifications_bp
    from routes.dashboard import dashboard_bp
    from routes.smart import smart_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(transactions_bp, url_prefix="/api/transactions")
    app.register_blueprint(budgets_bp, url_prefix="/api/budgets")
    app.register_blueprint(goals_bp, url_prefix="/api/goals")
    app.register_blueprint(reports_bp, url_prefix="/api/reports")
    app.register_blueprint(notifications_bp, url_prefix="/api/notifications")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")
    app.register_blueprint(smart_bp, url_prefix="/api/smart")

    # Scheduler
    if start_scheduler:
        from scheduler import init_scheduler
        init_scheduler(app)

    return app
