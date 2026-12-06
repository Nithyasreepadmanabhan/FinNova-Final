from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from app import db, bcrypt
from models.models import User

auth_bp = Blueprint("auth", __name__)


def email_matches(email):
    return User.query.filter(func.lower(User.email) == email.lower())


def valid_password(password):
    return isinstance(password, str) and len(password) >= 8 and len(password.encode("utf-8")) <= 72


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not all(isinstance(data.get(k), str) for k in ("name", "email", "password")):
        return jsonify({"error": "Missing required fields"}), 400

    name = data["name"].strip()
    email = data["email"].strip().lower()
    password = data["password"]
    local, separator, domain = email.partition("@")
    if not 1 <= len(name) <= 100:
        return jsonify({"error": "Enter a name between 1 and 100 characters"}), 400
    if len(email) > 150 or not (local and separator and domain) or "@" in domain or any(c.isspace() for c in email):
        return jsonify({"error": "Enter a valid email address"}), 400
    if not valid_password(password):
        return jsonify({"error": "Use at least 8 characters and no more than 72 bytes for the password"}), 400

    if email_matches(email).first():
        return jsonify({"error": "Email already registered"}), 409

    hashed = bcrypt.generate_password_hash(password).decode("utf-8")
    user = User(name=name, email=email, password_hash=hashed)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        if email_matches(email).first():
            return jsonify({"error": "Email already registered"}), 409
        raise

    token = create_access_token(identity=user.id)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not all(isinstance(data.get(k), str) and data[k] for k in ("email", "password")):
        return jsonify({"error": "Missing credentials"}), 400

    email = data["email"].strip()
    user = User.query.filter_by(email=email).first()
    if user is None:
        matches = email_matches(email).limit(2).all()
        user = matches[0] if len(matches) == 1 else None
    # Earlier bcrypt releases truncated long passwords before hashing.
    password = data["password"].encode("utf-8")[:72]
    if not user or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password"}), 401

    token = create_access_token(identity=user.id)
    return jsonify({"token": token, "user": user.to_dict()}), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({"user": user.to_dict()}), 200


@auth_bp.route("/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Enter profile details"}), 400

    password = data.get("password")
    if password and not valid_password(password):
        return jsonify({"error": "Use at least 8 characters and no more than 72 bytes for the password"}), 400
    if "name" in data:
        name = data["name"]
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
            return jsonify({"error": "Enter a name between 1 and 100 characters"}), 400
        data["name"] = name.strip()

    for field in ("name", "currency", "theme", "avatar_url"):
        if field in data:
            setattr(user, field, data[field])

    if password:
        user.password_hash = bcrypt.generate_password_hash(password).decode("utf-8")

    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200
