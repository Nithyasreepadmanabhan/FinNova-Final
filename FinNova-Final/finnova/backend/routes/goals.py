from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Goal
from datetime import date

goals_bp = Blueprint("goals", __name__)


@goals_bp.route("/", methods=["GET"])
@jwt_required()
def list_goals():
    user_id = get_jwt_identity()
    goals = Goal.query.filter_by(user_id=user_id).all()
    return jsonify({"goals": [g.to_dict() for g in goals]}), 200


@goals_bp.route("/", methods=["POST"])
@jwt_required()
def create_goal():
    user_id = get_jwt_identity()
    data = request.get_json()
    goal = Goal(
        user_id=user_id,
        name=data["name"],
        target_amount=data["target_amount"],
        current_amount=data.get("current_amount", 0),
        deadline=date.fromisoformat(data["deadline"]) if data.get("deadline") else None,
        icon=data.get("icon", "target"),
        color=data.get("color", "#7C3AED"),
    )
    db.session.add(goal)
    db.session.commit()
    return jsonify({"goal": goal.to_dict()}), 201


@goals_bp.route("/<goal_id>", methods=["PUT"])
@jwt_required()
def update_goal(goal_id):
    user_id = get_jwt_identity()
    goal = Goal.query.filter_by(id=goal_id, user_id=user_id).first_or_404()
    data = request.get_json()

    for field in ("name", "target_amount", "current_amount", "icon", "color"):
        if field in data:
            setattr(goal, field, data[field])
    if "deadline" in data:
        goal.deadline = date.fromisoformat(data["deadline"]) if data["deadline"] else None

    db.session.commit()
    return jsonify({"goal": goal.to_dict()}), 200


@goals_bp.route("/<goal_id>", methods=["DELETE"])
@jwt_required()
def delete_goal(goal_id):
    user_id = get_jwt_identity()
    goal = Goal.query.filter_by(id=goal_id, user_id=user_id).first_or_404()
    db.session.delete(goal)
    db.session.commit()
    return jsonify({"message": "Deleted"}), 200
