from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Budget, Transaction
from datetime import date
from sqlalchemy import func

budgets_bp = Blueprint("budgets", __name__)


@budgets_bp.route("/", methods=["GET"])
@jwt_required()
def list_budgets():
    user_id = get_jwt_identity()
    month = int(request.args.get("month", date.today().month))
    year = int(request.args.get("year", date.today().year))

    budgets = Budget.query.filter_by(user_id=user_id, month=month, year=year).all()

    result = []
    for b in budgets:
        spent = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.category == b.category,
            func.extract("month", Transaction.date) == month,
            func.extract("year", Transaction.date) == year,
        ).scalar() or 0

        result.append({
            **b.to_dict(),
            "spent": float(spent),
            "remaining": float(b.monthly_limit) - float(spent),
            "percentage": round((float(spent) / float(b.monthly_limit)) * 100, 1) if b.monthly_limit > 0 else 0,
        })

    return jsonify({"budgets": result}), 200


@budgets_bp.route("/", methods=["POST"])
@jwt_required()
def create_budget():
    user_id = get_jwt_identity()
    data = request.get_json()

    existing = Budget.query.filter_by(
        user_id=user_id,
        category=data["category"],
        month=data["month"],
        year=data["year"]
    ).first()

    if existing:
        existing.monthly_limit = data["monthly_limit"]
        existing.alert_threshold = data.get("alert_threshold", 80)
        db.session.commit()
        return jsonify({"budget": existing.to_dict()}), 200

    budget = Budget(
        user_id=user_id,
        category=data["category"],
        monthly_limit=data["monthly_limit"],
        month=data["month"],
        year=data["year"],
        alert_threshold=data.get("alert_threshold", 80),
    )
    db.session.add(budget)
    db.session.commit()
    return jsonify({"budget": budget.to_dict()}), 201


@budgets_bp.route("/<budget_id>", methods=["DELETE"])
@jwt_required()
def delete_budget(budget_id):
    user_id = get_jwt_identity()
    budget = Budget.query.filter_by(id=budget_id, user_id=user_id).first_or_404()
    db.session.delete(budget)
    db.session.commit()
    return jsonify({"message": "Deleted"}), 200
