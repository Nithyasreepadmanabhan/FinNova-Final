from apscheduler.schedulers.background import BackgroundScheduler
from datetime import date
import logging

logger = logging.getLogger(__name__)
scheduler = BackgroundScheduler()


def process_recurring_transactions(app):
    """Generate due recurring transactions."""
    with app.app_context():
        from app import db
        from models.models import Transaction, Notification
        today = date.today()

        due = Transaction.query.filter(
            Transaction.is_recurring == True,
            Transaction.next_run_date <= today,
        ).all()

        for parent in due:
            if parent.recurrence_end_date and today > parent.recurrence_end_date:
                parent.is_recurring = False
                parent.next_run_date = None
                db.session.commit()
                continue

            child = Transaction(
                user_id=parent.user_id,
                type=parent.type,
                amount=parent.amount,
                category=parent.category,
                description=parent.description,
                notes="Auto-generated recurring",
                payment_method=parent.payment_method,
                date=today,
                is_recurring=False,
                parent_transaction_id=parent.id,
            )
            db.session.add(child)

            from routes.transactions import next_run as calc_next
            parent.next_run_date = calc_next(parent.recurrence_type, today)
            db.session.commit()
            logger.info(f"Generated recurring txn for user {parent.user_id}: {parent.category}")


def check_budget_alerts(app):
    """Send budget alerts when spending exceeds threshold."""
    with app.app_context():
        from app import db
        from models.models import Budget, Transaction, Notification
        from sqlalchemy import func

        today = date.today()
        budgets = Budget.query.all()

        for b in budgets:
            spent = db.session.query(func.sum(Transaction.amount)).filter(
                Transaction.user_id == b.user_id,
                Transaction.type == "expense",
                Transaction.category == b.category,
                func.extract("month", Transaction.date) == b.month,
                func.extract("year", Transaction.date) == b.year,
            ).scalar() or 0

            pct = (float(spent) / float(b.monthly_limit)) * 100 if b.monthly_limit > 0 else 0

            if pct >= b.alert_threshold:
                existing = Notification.query.filter_by(
                    user_id=b.user_id,
                    type="budget_alert",
                    title=f"Budget Alert: {b.category}",
                    is_read=False,
                ).first()
                if not existing:
                    notif = Notification(
                        user_id=b.user_id,
                        type="budget_alert",
                        title=f"Budget Alert: {b.category}",
                        message=f"You've used {pct:.1f}% of your {b.category} budget (₹{spent:.0f} / ₹{b.monthly_limit:.0f}).",
                    )
                    db.session.add(notif)
            db.session.commit()


def send_monthly_summary(app):
    """Send monthly summary notifications."""
    with app.app_context():
        from app import db
        from models.models import User, Transaction, Notification
        from sqlalchemy import func

        today = date.today()
        if today.day != 1:
            return

        prev_month = (today.month - 2) % 12 + 1
        prev_year = today.year if today.month > 1 else today.year - 1

        for user in User.query.all():
            income = db.session.query(func.sum(Transaction.amount)).filter(
                Transaction.user_id == user.id, Transaction.type == "income",
                func.extract("month", Transaction.date) == prev_month,
                func.extract("year", Transaction.date) == prev_year,
            ).scalar() or 0

            expense = db.session.query(func.sum(Transaction.amount)).filter(
                Transaction.user_id == user.id, Transaction.type == "expense",
                func.extract("month", Transaction.date) == prev_month,
                func.extract("year", Transaction.date) == prev_year,
            ).scalar() or 0

            notif = Notification(
                user_id=user.id,
                type="monthly_summary",
                title=f"Monthly Summary – {prev_month}/{prev_year}",
                message=f"Income: ₹{income:.0f} | Expenses: ₹{expense:.0f} | Savings: ₹{float(income)-float(expense):.0f}",
            )
            db.session.add(notif)
        db.session.commit()


def init_scheduler(app):
    scheduler.add_job(process_recurring_transactions, "cron", hour=0, minute=5, args=[app])
    scheduler.add_job(check_budget_alerts, "interval", hours=6, args=[app])
    scheduler.add_job(send_monthly_summary, "cron", day=1, hour=8, args=[app])

    if not scheduler.running:
        scheduler.start()
    logger.info("FinNova scheduler started.")
