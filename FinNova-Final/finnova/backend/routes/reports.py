from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Transaction
from datetime import date
from sqlalchemy import func
import io, csv

reports_bp = Blueprint("reports", __name__)


@reports_bp.route("/summary", methods=["GET"])
@jwt_required()
def summary():
    user_id = get_jwt_identity()
    month = int(request.args.get("month", date.today().month))
    year = int(request.args.get("year", date.today().year))

    rows = db.session.query(
        Transaction.category,
        Transaction.type,
        func.sum(Transaction.amount).label("total")
    ).filter(
        Transaction.user_id == user_id,
        func.extract("month", Transaction.date) == month,
        func.extract("year", Transaction.date) == year,
    ).group_by(Transaction.category, Transaction.type).all()

    by_category = {}
    for r in rows:
        key = r.category
        if key not in by_category:
            by_category[key] = {"income": 0, "expense": 0}
        by_category[key][r.type] += float(r.total)

    return jsonify({"by_category": by_category, "month": month, "year": year}), 200


@reports_bp.route("/export/csv", methods=["GET"])
@jwt_required()
def export_csv():
    user_id = get_jwt_identity()
    month = request.args.get("month")
    year = request.args.get("year")

    q = Transaction.query.filter_by(user_id=user_id)
    if month and year:
        q = q.filter(
            func.extract("month", Transaction.date) == int(month),
            func.extract("year", Transaction.date) == int(year),
        )
    transactions = q.order_by(Transaction.date.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Type", "Category", "Amount", "Description", "Payment Method", "Notes"])
    for t in transactions:
        writer.writerow([t.date, t.type, t.category, t.amount, t.description, t.payment_method, t.notes])

    output.seek(0)
    return send_file(
        io.BytesIO(output.getvalue().encode()),
        mimetype="text/csv",
        as_attachment=True,
        download_name=f"finnova_transactions_{month or 'all'}_{year or ''}.csv"
    )


@reports_bp.route("/export/pdf", methods=["GET"])
@jwt_required()
def export_pdf():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas
    from reportlab.lib import colors

    user_id = get_jwt_identity()
    month = request.args.get("month")
    year = request.args.get("year")

    q = Transaction.query.filter_by(user_id=user_id)
    if month and year:
        q = q.filter(
            func.extract("month", Transaction.date) == int(month),
            func.extract("year", Transaction.date) == int(year),
        )
    transactions = q.order_by(Transaction.date.desc()).all()

    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    c.setFont("Helvetica-Bold", 20)
    c.setFillColor(colors.HexColor("#7C3AED"))
    c.drawString(50, height - 60, "FinNova – Transaction Report")

    c.setFont("Helvetica", 11)
    c.setFillColor(colors.black)
    y = height - 100
    headers = ["Date", "Type", "Category", "Amount", "Description"]
    x_positions = [50, 120, 190, 280, 360]

    c.setFont("Helvetica-Bold", 10)
    for h, x in zip(headers, x_positions):
        c.drawString(x, y, h)
    y -= 20

    c.setFont("Helvetica", 9)
    for t in transactions:
        if y < 60:
            c.showPage()
            y = height - 60
        row = [str(t.date), t.type, t.category, f"₹{t.amount:.2f}", t.description or ""]
        for val, x in zip(row, x_positions):
            c.drawString(x, y, str(val)[:30])
        y -= 16

    c.save()
    buffer.seek(0)
    return send_file(buffer, mimetype="application/pdf", as_attachment=True, download_name="finnova_report.pdf")
