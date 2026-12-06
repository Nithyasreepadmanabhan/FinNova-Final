# FinNova — Smart Personal Finance App

A personal finance application built with React, Flask, and Supabase PostgreSQL.

---

## Tech Stack

| Layer       | Tech                                              |
|-------------|---------------------------------------------------|
| Frontend    | React 18, Tailwind CSS, Recharts, React Router 6  |
| Backend     | Python Flask, Flask-JWT-Extended, APScheduler     |
| Database    | Supabase PostgreSQL + SQLAlchemy ORM              |
| Auth        | JWT tokens, bcrypt password hashing               |
| Automation  | APScheduler (recurring txns, budget alerts)       |
| QR Scan     | html5-qrcode                                      |

---

## Project Structure

```
finnova/
├── schema.sql               # Legacy standalone PostgreSQL DDL
├── docker-compose.yml       # Full stack Docker setup
├── backend/
│   ├── run.py               # Entrypoint
│   ├── app.py               # Flask factory
│   ├── init_db.py            # Creates the application schema and tables
│   ├── scheduler.py         # APScheduler jobs
│   ├── seed.py              # Demo data seeder
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── config/settings.py
│   ├── models/models.py     # SQLAlchemy models
│   └── routes/
│       ├── auth.py          # Register/Login/Profile
│       ├── transactions.py  # CRUD + filters
│       ├── budgets.py       # Monthly budgets
│       ├── goals.py         # Savings goals
│       ├── reports.py       # Charts + CSV/PDF export
│       ├── notifications.py
│       └── dashboard.py     # Summary stats
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css        # CSS variables + theme
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ThemeContext.jsx
        ├── services/api.js
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── Transactions.jsx  # + QR scanner
            ├── Budgets.jsx
            ├── Goals.jsx
            ├── Reports.jsx       # + CSV/PDF export
            └── Profile.jsx       # + Notifications
```

---

## Quick Start — Local Development

### Prerequisites
- Python 3.12+
- Node.js 20+
- A Supabase project

### 1. Clone & configure

```bash
git clone <repo>
cd finnova
```

### 2. Connect Supabase

In your Supabase project, open **Connect** and copy the **Session pooler** PostgreSQL connection URI. Put it in `backend/.env` as `SUPABASE_DB_URL`. Substitute the database password and URL-encode any reserved characters in it, such as `@` as `%40`. Keep the URI on the backend and generate separate random values for `SECRET_KEY` and `JWT_SECRET_KEY`.

FinNova connects over TLS and stores its tables in the `finnova` schema. Keep that schema out of the Supabase Data API's exposed schemas. FinNova uses its Flask API for authentication and data access.

### 3. Backend

```bash
cd backend
cp .env.example .env
# Fill in your Supabase connection URI and backend secrets.

python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create missing tables and preserve existing records.
python init_db.py

# Start backend
python run.py
# → Running on http://localhost:5000
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
# → Running on http://localhost:5173
```

### 5. Open app

Visit: http://localhost:5173

For a local demo, clear `SUPABASE_DB_URL` and set `DATABASE_URL=sqlite:///finnova-local.sqlite3` in `backend/.env`, then run `python seed.py` from `backend`. The demo credentials are:
- Email: `demo@finnova.app`
- Password: `demo1234`

---

## Quick Start — Docker

```bash
cp backend/.env.example backend/.env
# Fill in your Supabase connection URI and backend secrets.
docker-compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

For a hosted Flask deployment, set the backend environment variables on the host and run `python init_db.py` before starting Gunicorn. Use one worker while APScheduler runs inside the web process. Set `FRONTEND_URL` to your deployed frontend origin.

---

## API Reference

### Auth
| Method | Endpoint              | Description        |
|--------|-----------------------|--------------------|
| POST   | `/api/auth/register`  | Create account     |
| POST   | `/api/auth/login`     | Get JWT token      |
| GET    | `/api/auth/me`        | Current user       |
| PUT    | `/api/auth/profile`   | Update profile     |

### Transactions
| Method | Endpoint                      | Description         |
|--------|-------------------------------|---------------------|
| GET    | `/api/transactions/`          | List (paginated)    |
| POST   | `/api/transactions/`          | Create              |
| PUT    | `/api/transactions/<id>`      | Update              |
| DELETE | `/api/transactions/<id>`      | Delete              |

### Reports
| Method | Endpoint                          | Description      |
|--------|-----------------------------------|------------------|
| GET    | `/api/reports/summary`            | Category summary |
| GET    | `/api/reports/export/csv`         | Download CSV     |
| GET    | `/api/reports/export/pdf`         | Download PDF     |

---

## Scheduler Jobs

| Job                         | Schedule        | Description                          |
|-----------------------------|-----------------|--------------------------------------|
| `process_recurring_transactions` | Daily 00:05 | Auto-generate due recurring txns    |
| `check_budget_alerts`       | Every 6 hours   | Notify when budget threshold hit     |
| `send_monthly_summary`      | 1st of month    | Monthly income/expense notification  |

---

## Features

- **Auth** — JWT login/register, profile management
- **Dashboard** — Balance, income, expense, savings, 6-month trend charts
- **Transactions** — Add/edit/delete, search, filter, QR scanner, recurring
- **Budgets** — Set monthly category limits, progress bars, over-budget alerts
- **Goals** — Track savings goals with icons, colors, deadlines
- **Reports** — Pie/bar charts, category breakdown, CSV + PDF export
- **Theme** — Dark / Light mode with localStorage persistence
- **Automation** — APScheduler handles recurring transactions and alerts

---

## Environment Variables

```env
SUPABASE_DB_URL=postgresql://postgres.PROJECT_REF:URL_ENCODED_PASSWORD@POOLER_HOST:5432/postgres?sslmode=require
SECRET_KEY=your-secret-key
JWT_SECRET_KEY=your-jwt-secret
FLASK_ENV=development
FRONTEND_URL=http://localhost:5173
```

`SUPABASE_DB_URL` takes precedence over the optional `DATABASE_URL` for local development. `python init_db.py` creates tables on the configured database. Moving records from an existing database requires a separate data migration.
