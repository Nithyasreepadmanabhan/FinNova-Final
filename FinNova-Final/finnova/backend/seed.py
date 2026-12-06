"""
Seed script — populates the database with demo data.
Run: python seed.py
"""
from app import create_app, db, bcrypt
from init_db import init_database
from models.models import User, Transaction, Budget, Goal, Notification
from datetime import date, timedelta
import random

CATEGORIES_EXPENSE = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Utilities']
CATEGORIES_INCOME  = ['Salary', 'Freelance', 'Investment']

def seed():
    app = create_app(start_scheduler=False)
    with app.app_context():
        if app.config.get("SUPABASE_SCHEMA"):
            raise SystemExit("Demo data requires a local DATABASE_URL.")
        init_database()
        if User.query.filter_by(email="demo@finnova.app").first():
            print("Demo account already exists.")
            return

        # Demo user
        pw = bcrypt.generate_password_hash("demo1234").decode()
        user = User(name="Aryan Mehta", email="demo@finnova.app", password_hash=pw, currency="INR", theme="dark")
        db.session.add(user)
        db.session.flush()

        today = date.today()

        # Transactions — last 90 days
        for i in range(90):
            d = today - timedelta(days=i)
            # expense
            db.session.add(Transaction(
                user_id=user.id, type="expense",
                amount=round(random.uniform(100, 3000), 2),
                category=random.choice(CATEGORIES_EXPENSE),
                description=f"Expense on {d}",
                payment_method=random.choice(["upi","card","cash"]),
                date=d,
            ))
            if i % 30 == 0:
                db.session.add(Transaction(
                    user_id=user.id, type="income",
                    amount=75000, category="Salary",
                    description="Monthly salary", payment_method="net_banking", date=d,
                    is_recurring=True, recurrence_type="monthly",
                ))

        # Budgets
        for cat, limit in [("Food", 8000), ("Transport", 3000), ("Shopping", 5000), ("Entertainment", 2000)]:
            db.session.add(Budget(
                user_id=user.id, category=cat, monthly_limit=limit,
                month=today.month, year=today.year, alert_threshold=80,
            ))

        # Goals
        goals_data = [
            ("MacBook Pro", 150000, 45000, "💻", "#7C3AED", today + timedelta(days=180)),
            ("Europe Trip", 200000, 80000, "✈️", "#3B82F6", today + timedelta(days=365)),
            ("Emergency Fund", 300000, 120000, "🏦", "#10B981", today + timedelta(days=730)),
        ]
        for name, target, current, icon, color, deadline in goals_data:
            db.session.add(Goal(
                user_id=user.id, name=name, target_amount=target,
                current_amount=current, icon=icon, color=color, deadline=deadline,
            ))

        # Notifications
        db.session.add(Notification(
            user_id=user.id, type="budget_alert",
            title="Budget Alert: Food",
            message="You've used 85% of your Food budget this month.",
        ))
        db.session.add(Notification(
            user_id=user.id, type="monthly_summary",
            title="Monthly Summary",
            message="Income: ₹75,000 | Expenses: ₹42,300 | Savings: ₹32,700",
        ))

        db.session.commit()
        print("✅ Seeded: demo@finnova.app / demo1234")

if __name__ == "__main__":
    seed()
