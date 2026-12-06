import unittest
from datetime import date
from unittest.mock import patch

from app import bcrypt, create_app, db
from init_db import init_database
from models.models import User


class FinNovaApiTest(unittest.TestCase):
    def setUp(self):
        config = {
            "SUPABASE_DB_URL": "",
            "DATABASE_URL": "sqlite:///:memory:",
            "JWT_SECRET_KEY": "finnova-test-only-signing-key-0123456789",
        }
        with patch.dict("os.environ", config):
            self.app = create_app(start_scheduler=False)
        self.app.config["TESTING"] = True
        with self.app.app_context():
            init_database()
        self.client = self.app.test_client()

    def login(self, email, password="demo-password", expected=200):
        response = self.client.post("/api/auth/login", json={"email": email, "password": password})
        self.assertEqual(response.status_code, expected, response.json)
        return response.json

    def register(self, email, expected=201):
        response = self.client.post(
            "/api/auth/register",
            json={"name": " FinNova Test ", "email": email, "password": "demo-password"},
        )
        self.assertEqual(response.status_code, expected, response.json)
        return response.json

    def request(self, method, path, token, data=None, expected=200):
        response = self.client.open(path, method=method, headers={"Authorization": "Bearer " + token}, json=data)
        self.assertEqual(response.status_code, expected, response.get_data()[:300])
        return response

    def test_signup_persists_and_login_ignores_case_and_surrounding_whitespace(self):
        registered = self.register("  Finance.User@Example.invalid ")
        self.assertEqual(registered["user"]["email"], "finance.user@example.invalid")
        signed_in = self.login("  FINANCE.USER@example.invalid ")
        self.assertEqual(signed_in["user"]["id"], registered["user"]["id"])
        self.register("Finance.User@example.invalid", expected=409)
        self.login("finance.user@example.invalid", password="wrong-password", expected=401)
        self.request("GET", "/api/auth/me", signed_in["token"])

    def test_existing_mixed_case_account_and_password_update(self):
        with self.app.app_context():
            password_hash = bcrypt.generate_password_hash("demo-password").decode()
            db.session.add(User(email="Legacy.User@Example.invalid", name="Legacy User", password_hash=password_hash))
            db.session.commit()
        signed_in = self.login("legacy.user@example.invalid")
        self.register("legacy.user@example.invalid", expected=409)
        self.request("PUT", "/api/auth/profile", signed_in["token"], {"password": "new-password", "name": " Updated "})
        self.assertEqual(self.login("LEGACY.USER@EXAMPLE.INVALID", password="new-password")["user"]["name"], "Updated")
        self.login("legacy.user@example.invalid", expected=401)

    def test_finance_routes_and_exports(self):
        token = self.register("features@example.invalid")["token"]
        today = date.today()
        transaction = self.request(
            "POST", "/api/transactions/", token,
            {"type": "expense", "category": "Food", "amount": "24.75", "date": today.isoformat()},
            expected=201,
        ).json["transaction"]
        transaction_path = "/api/transactions/" + transaction["id"]
        self.request("PUT", transaction_path, token, {"amount": "32.50"})
        other = self.register("other@example.invalid")["token"]
        self.request("DELETE", transaction_path, other, expected=404)
        self.assertEqual(self.request("GET", "/api/transactions/?category=Food", token).json["total"], 1)
        budget = {"category": "Food", "monthly_limit": 100, "month": today.month, "year": today.year}
        self.request("POST", "/api/budgets/", token, budget, expected=201)
        self.request("POST", "/api/budgets/", token, {**budget, "monthly_limit": 120})
        self.assertEqual(self.request("GET", "/api/budgets/", token).json["budgets"][0]["remaining"], 87.5)
        goal = self.request(
            "POST", "/api/goals/", token,
            {"name": "Emergency Fund", "target_amount": 1000, "current_amount": 50}, expected=201,
        ).json["goal"]
        goal_path = "/api/goals/" + goal["id"]
        self.request("PUT", goal_path, token, {"current_amount": 75})
        self.assertEqual(self.request("GET", "/api/goals/", token).json["goals"][0]["current_amount"], 75)
        self.request("GET", "/api/dashboard/", token)
        self.request("GET", "/api/reports/summary", token)
        self.assertIn(b"32.50", self.request("GET", "/api/reports/export/csv", token).data)
        self.assertTrue(self.request("GET", "/api/reports/export/pdf", token).data.startswith(b"%PDF-"))
        self.request("DELETE", goal_path, token)
        self.request("DELETE", transaction_path, token)

    def test_recurrence_updates_and_leap_year(self):
        token = self.register("recurring@example.invalid")["token"]
        record = self.request(
            "POST", "/api/transactions/", token,
            {"type": "expense", "category": "Food", "amount": "25", "date": "2028-01-31",
             "is_recurring": True, "recurrence_type": "monthly"}, expected=201,
        ).json["transaction"]
        self.assertEqual(record["next_run_date"], "2028-02-29")
        path = "/api/transactions/" + record["id"]
        updated = self.request("PUT", path, token, {"recurrence_end_date": "2028-03-31"}).json["transaction"]
        self.assertEqual(updated["recurrence_end_date"], "2028-03-31")
        self.assertEqual(updated["next_run_date"], "2028-02-29")
        paused = self.request("PUT", path, token, {"is_recurring": False}).json["transaction"]
        self.assertIsNone(paused["next_run_date"])

    def test_voice_qr_and_demo_bank_sync(self):
        token = self.register("smart@example.invalid")["token"]
        transcript = {"text": "Spent 1,500 on lunch via UPI"}
        voice = self.request("POST", "/api/smart/voice-parse", token, transcript).json["result"]
        self.assertEqual((voice["amount"], voice["category"]), (1500, "Food"))
        self.request("POST", "/api/smart/voice-save", token, transcript, expected=201)
        qr = self.request("POST", "/api/smart/qr-parse", token, {"raw": "upi://pay?pa=demo%40upi&am=12.50"})
        self.assertEqual(qr.json["transaction"]["amount"], 12.5)
        invalid = self.request("POST", "/api/smart/qr-parse", token, {"raw": "upi://pay?pa=demo%40upi&am=invalid"})
        self.assertEqual(invalid.json["transaction"]["amount"], 0)
        self.request("GET", "/api/smart/bank/list", token)
        self.request("POST", "/api/smart/bank/connect", token, {"bank_id": "hdfc"})
        self.request("POST", "/api/smart/bank/sync", token, {"account_id": "unknown"}, expected=404)
        account = {"account_id": "hdfc-sav"}
        self.assertEqual(self.request("POST", "/api/smart/bank/sync", token, account).json["imported"], 10)
        self.assertEqual(self.request("POST", "/api/smart/bank/sync", token, account).json["imported"], 0)
        notifications = self.request("GET", "/api/notifications/", token).json["notifications"]
        self.assertTrue(any(item["type"] == "bank_sync" for item in notifications))
        self.request("PUT", "/api/notifications/read-all", token)
        notifications = self.request("GET", "/api/notifications/", token).json["notifications"]
        self.assertTrue(all(item["is_read"] for item in notifications))
