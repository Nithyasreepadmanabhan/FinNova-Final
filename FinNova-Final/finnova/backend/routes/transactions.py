from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Transaction
from datetime import date, timedelta
from calendar import monthrange

transactions_bp = Blueprint("transactions", __name__)

def next_run(recurrence_type: str, from_date: date) -> date:
    if recurrence_type == "daily":
        return from_date + timedelta(days=1)
    elif recurrence_type == "weekly":
        return from_date + timedelta(weeks=1)
    elif recurrence_type == "monthly":
        month = from_date.month + 1
        year = from_date.year + (month - 1) // 12
        month = (month - 1) % 12 + 1
        day = min(from_date.day, monthrange(year, month)[1])
        return date(year, month, day)
    return None


@transactions_bp.route("/", methods=["GET"])
@jwt_required()
def list_transactions():
    user_id = get_jwt_identity()
    q = Transaction.query.filter_by(user_id=user_id)

    type_filter = request.args.get("type")
    category = request.args.get("category")
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    search = request.args.get("search")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 20))

    if type_filter:
        q = q.filter_by(type=type_filter)
    if category:
        q = q.filter_by(category=category)
    if start_date:
        q = q.filter(Transaction.date >= start_date)
    if end_date:
        q = q.filter(Transaction.date <= end_date)
    if search:
        q = q.filter(
            (Transaction.description.ilike(f"%{search}%")) |
            (Transaction.category.ilike(f"%{search}%"))
        )

    total = q.count()
    transactions = q.order_by(Transaction.date.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        "transactions": [t.to_dict() for t in transactions.items],
        "total": total,
        "page": page,
        "pages": transactions.pages,
    }), 200


@transactions_bp.route("/", methods=["POST"])
@jwt_required()
def create_transaction():
    user_id = get_jwt_identity()
    data = request.get_json()

    txn = Transaction(
        user_id=user_id,
        type=data["type"],
        amount=data["amount"],
        category=data["category"],
        description=data.get("description", ""),
        notes=data.get("notes", ""),
        payment_method=data.get("payment_method", "cash"),
        date=date.fromisoformat(data.get("date", date.today().isoformat())),
        qr_data=data.get("qr_data"),
        is_recurring=data.get("is_recurring", False),
        recurrence_type=data.get("recurrence_type"),
        recurrence_end_date=date.fromisoformat(data["recurrence_end_date"]) if data.get("recurrence_end_date") else None,
    )

    if txn.is_recurring and txn.recurrence_type:
        txn.next_run_date = next_run(txn.recurrence_type, txn.date)

    db.session.add(txn)
    db.session.commit()
    return jsonify({"transaction": txn.to_dict()}), 201


@transactions_bp.route("/<txn_id>", methods=["PUT"])
@jwt_required()
def update_transaction(txn_id):
    user_id = get_jwt_identity()
    txn = Transaction.query.filter_by(id=txn_id, user_id=user_id).first_or_404()
    data = request.get_json()
    previous_schedule = (txn.is_recurring, txn.recurrence_type, txn.date)

    for field in ("type", "amount", "category", "description", "notes", "payment_method", "qr_data", "is_recurring", "recurrence_type"):
        if field in data:
            setattr(txn, field, data[field])
    if "date" in data:
        txn.date = date.fromisoformat(data["date"])
    if "recurrence_end_date" in data:
        txn.recurrence_end_date = date.fromisoformat(data["recurrence_end_date"]) if data["recurrence_end_date"] else None
    if not txn.is_recurring or not txn.recurrence_type:
        txn.next_run_date = None
    elif previous_schedule != (txn.is_recurring, txn.recurrence_type, txn.date) or txn.next_run_date is None:
        txn.next_run_date = next_run(txn.recurrence_type, txn.date)

    db.session.commit()
    return jsonify({"transaction": txn.to_dict()}), 200


@transactions_bp.route("/<txn_id>", methods=["DELETE"])
@jwt_required()
def delete_transaction(txn_id):
    user_id = get_jwt_identity()
    txn = Transaction.query.filter_by(id=txn_id, user_id=user_id).first_or_404()
    db.session.delete(txn)
    db.session.commit()
    return jsonify({"message": "Deleted"}), 200
