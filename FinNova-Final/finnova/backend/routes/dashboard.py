from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Transaction, Budget, Goal, Notification
from datetime import date
from sqlalchemy import func

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/", methods=["GET"])
@jwt_required()
def dashboard():
    user_id = get_jwt_identity()
    today = date.today()
    month = today.month
    year = today.year

    total_income = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.user_id == user_id, Transaction.type == "income",
        func.extract("month", Transaction.date) == month,
        func.extract("year", Transaction.date) == year,
    ).scalar() or 0

    total_expense = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.user_id == user_id, Transaction.type == "expense",
        func.extract("month", Transaction.date) == month,
        func.extract("year", Transaction.date) == year,
    ).scalar() or 0

    recent = Transaction.query.filter_by(user_id=user_id)\
        .order_by(Transaction.date.desc()).limit(5).all()

    unread_count = Notification.query.filter_by(user_id=user_id, is_read=False).count()

    # Monthly trend (last 6 months)
    trend = []
    for i in range(5, -1, -1):
        m = (month - i - 1) % 12 + 1
        y = year - ((month - i - 1) // 12)
        inc = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.user_id == user_id, Transaction.type == "income",
            func.extract("month", Transaction.date) == m,
            func.extract("year", Transaction.date) == y,
        ).scalar() or 0
        exp = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.user_id == user_id, Transaction.type == "expense",
            func.extract("month", Transaction.date) == m,
            func.extract("year", Transaction.date) == y,
        ).scalar() or 0
        trend.append({"month": f"{y}-{m:02d}", "income": float(inc), "expense": float(exp)})

    return jsonify({
        "balance": float(total_income) - float(total_expense),
        "total_income": float(total_income),
        "total_expense": float(total_expense),
        "savings": float(total_income) - float(total_expense),
        "recent_transactions": [t.to_dict() for t in recent],
        "unread_notifications": unread_count,
        "monthly_trend": trend,
    }), 200
