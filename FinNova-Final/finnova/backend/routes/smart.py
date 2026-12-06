import re
from math import isfinite
from sqlalchemy import select
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from models.models import Transaction, Notification, User
from datetime import date

smart_bp = Blueprint("smart", __name__)

# ─── Auto-categoriser keyword map ─────────────────────────────────────────────
CATEGORY_MAP = {
    "Food":          ["food","eat","swiggy","zomato","restaurant","lunch","dinner",
                      "breakfast","meal","coffee","cafe","grocery","blinkit","zepto",
                      "snack","pizza","burger","biryani","chai","tea","dominos","kfc","mcd"],
    "Transport":     ["uber","ola","cab","taxi","bus","metro","train","petrol","fuel",
                      "auto","flight","rapido","rickshaw","toll","parking","irctc","indigo"],
    "Shopping":      ["amazon","flipkart","myntra","shop","mall","clothes","shoes",
                      "buy","purchased","order","meesho","nykaa","ajio","tatacliq"],
    "Entertainment": ["netflix","spotify","movie","prime","hotstar","game","youtube",
                      "concert","show","ticket","pvr","inox","bookmyshow","disney"],
    "Health":        ["pharmacy","doctor","hospital","medicine","clinic","gym","health",
                      "apollo","medplus","diagnostic","lab","dentist","chemist","1mg"],
    "Education":     ["course","udemy","school","college","book","tuition","class",
                      "skillshare","coursera","fees","exam","byju","unacademy"],
    "Housing":       ["rent","maintenance","society","landlord","flat","house","pg"],
    "Utilities":     ["electricity","water","gas","mobile","recharge","broadband",
                      "internet","dth","emi","loan","bill","postpaid","airtel","jio","bsnl"],
    "Salary":        ["salary","pay","payroll","stipend","wages","ctc"],
    "Freelance":     ["freelance","client","project","invoice","gig","upwork","fiverr","toptal"],
    "Investment":    ["mf","mutual fund","sip","stock","share","crypto","fd",
                      "fixed deposit","ppf","nps","zerodha","groww","kuvera"],
}

AMOUNT_RE    = re.compile(r"(?<![\w,.])(?:rs\.?|inr|₹)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)(?![\d,.])", re.I)
TYPE_INCOME  = ["received","got","earned","income","salary","credited","added","paid me","deposited"]
PAYMENT_KEYS = {
    "gpay":        "upi", "phonepe":   "upi", "paytm":    "upi",
    "upi":         "upi", "card":      "card","credit":   "card",
    "debit":       "card","net banking":"net_banking",
    "cash":        "cash","wallet":    "wallet",
}


def auto_categorise(text: str) -> str:
    low = text.lower()
    for cat, keywords in CATEGORY_MAP.items():
        if any(k in low for k in keywords):
            return cat
    return "Other"


def parse_voice(text: str) -> dict:
    text_l = text.lower().strip()

    # Amount
    amounts = AMOUNT_RE.findall(text_l)
    amount  = float(amounts[0].replace(",", "")) if amounts else 0.0
    if not isfinite(amount) or amount > 9_999_999_999.99:
        amount = 0.0

    # Type
    txn_type = "expense"
    if any(w in text_l for w in TYPE_INCOME):
        txn_type = "income"

    # Category
    category = auto_categorise(text_l)

    # Clean description
    desc = AMOUNT_RE.sub(" ", text)
    desc = re.sub(r"\b(?:spent|paid|bought|received|got|earned|on|for|at|to|from|via|with|using)\b", "", desc, flags=re.I)
    desc = re.sub(r"\s+", " ", desc).strip(".•, ")

    # Payment method
    payment_method = "upi"
    for key, val in PAYMENT_KEYS.items():
        if key in text_l:
            payment_method = val
            break

    return {
        "type":           txn_type,
        "amount":         amount,
        "category":       category,
        "description":    desc or text,
        "payment_method": payment_method,
        "date":           date.today().isoformat(),
        "source":         "voice",
        "confidence":     "high" if amount > 0 else "low",
    }


def parse_qr(raw: str) -> dict:
    """Parse UPI / BharatQR / generic QR strings."""
    result = {
        "raw": raw, "is_upi": False,
        "payee": "", "amount": "", "note": "", "vpa": ""
    }
    if not raw:
        return result

    if raw.lower().startswith("upi://"):
        try:
            from urllib.parse import urlparse, parse_qs
            p  = urlparse(raw)
            qs = parse_qs(p.query)
            result.update(
                is_upi = True,
                vpa    = qs.get("pa",  [""])[0],
                payee  = qs.get("pn",  [qs.get("pa",[""])[0]])[0],
                amount = qs.get("am",  [""])[0],
                note   = qs.get("tn",  qs.get("tr", [""]))[0],
            )
        except Exception:
            pass
    elif "pa=" in raw.lower():
        result["is_upi"] = True
        for pair in re.split(r"[&;\n]", raw):
            if "=" not in pair:
                continue
            k, _, v = pair.partition("=")
            k = k.strip().lower()
            if k == "pa":  result["vpa"]    = v.strip()
            if k == "pn":  result["payee"]  = v.strip()
            if k == "am":  result["amount"] = v.strip()
            if k == "tn":  result["note"]   = v.strip()
        if not result["payee"]:
            result["payee"] = result["vpa"]

    return result


# ─── Mock bank data (replace with real Plaid/Setu/AA API in production) ──────
MOCK_BANKS = [
    {"id": "hdfc",  "name": "HDFC Bank",      "logo": "🏦", "color": "#003087"},
    {"id": "sbi",   "name": "SBI",            "logo": "🏛️", "color": "#22409A"},
    {"id": "icici", "name": "ICICI Bank",     "logo": "🔵", "color": "#F36523"},
    {"id": "axis",  "name": "Axis Bank",      "logo": "🟣", "color": "#97144D"},
    {"id": "kotak", "name": "Kotak Mahindra", "logo": "🟠", "color": "#EF4E23"},
    {"id": "yes",   "name": "Yes Bank",       "logo": "💙", "color": "#0033A0"},
]

MOCK_ACCOUNTS = {
    "hdfc":  [{"id":"hdfc-sav","type":"Savings","number":"XXXX 4821","balance":145200.50},
              {"id":"hdfc-cc", "type":"Credit Card","number":"XXXX 9103","balance":-12500.00}],
    "sbi":   [{"id":"sbi-sav", "type":"Savings","number":"XXXX 3317","balance":89300.00}],
    "icici": [{"id":"icici-sav","type":"Savings","number":"XXXX 7762","balance":221000.00}],
    "axis":  [{"id":"axis-sav","type":"Savings","number":"XXXX 5540","balance":67850.00}],
    "kotak": [{"id":"kotak-sav","type":"Savings","number":"XXXX 1196","balance":38400.00}],
    "yes":   [{"id":"yes-sav", "type":"Savings","number":"XXXX 2289","balance":15600.00}],
}

MOCK_TXNS = [
    {"date":"2026-04-20","desc":"Swiggy Order",   "amount":-620,  "cat":"Food"},
    {"date":"2026-04-19","desc":"Salary Credit",  "amount":85000, "cat":"Salary"},
    {"date":"2026-04-18","desc":"Amazon Purchase","amount":-3450, "cat":"Shopping"},
    {"date":"2026-04-17","desc":"Metro Card",     "amount":-500,  "cat":"Transport"},
    {"date":"2026-04-16","desc":"Netflix",        "amount":-499,  "cat":"Entertainment"},
    {"date":"2026-04-15","desc":"Electricity Bill","amount":-1800,"cat":"Utilities"},
    {"date":"2026-04-14","desc":"Gym Membership", "amount":-1500, "cat":"Health"},
    {"date":"2026-04-13","desc":"Freelance Pay",  "amount":15000, "cat":"Freelance"},
    {"date":"2026-04-12","desc":"Uber Ride",      "amount":-280,  "cat":"Transport"},
    {"date":"2026-04-11","desc":"Grocery - Blinkit","amount":-1240,"cat":"Food"},
]


# ─── Routes ────────────────────────────────────────────────────────────────────

@smart_bp.post("/voice-parse")
@jwt_required()
def voice_parse():
    """Parse a voice transcript and return a pre-filled transaction dict."""
    d    = request.get_json() or {}
    text = d.get("text", "").strip()
    if not text:
        return jsonify(error="'text' is required"), 400
    return jsonify(result=parse_voice(text)), 200


@smart_bp.post("/voice-save")
@jwt_required()
def voice_save():
    """Parse voice text AND immediately save the transaction."""
    user_id = get_jwt_identity()
    d       = request.get_json() or {}
    text    = d.get("text", "").strip()
    if not text:
        return jsonify(error="'text' is required"), 400

    parsed = parse_voice(text)
    if parsed["amount"] <= 0:
        return jsonify(error="Could not detect an amount in the voice input", parsed=parsed), 422

    txn = Transaction(
        user_id        = user_id,
        type           = parsed["type"],
        amount         = parsed["amount"],
        category       = parsed["category"],
        description    = parsed["description"],
        payment_method = parsed["payment_method"],
        date           = date.today(),
    )
    db.session.add(txn)
    db.session.commit()
    return jsonify(transaction=txn.to_dict(), parsed=parsed), 201


@smart_bp.post("/qr-parse")
@jwt_required()
def qr_parse():
    """Parse a raw QR string and return pre-filled transaction data."""
    d   = request.get_json() or {}
    raw = d.get("raw", "").strip()
    if not raw:
        return jsonify(error="'raw' is required"), 400

    parsed = parse_qr(raw)
    try:
        amount = float(parsed["amount"])
    except ValueError:
        amount = 0
    if not isfinite(amount) or not 0 < amount <= 9_999_999_999.99:
        amount = 0
    txn_prefill = {
        "type":           "expense",
        "amount":         amount,
        "category":       auto_categorise(f"{parsed.get('note','')} {parsed.get('payee','')}"),
        "description":    parsed.get("payee") or parsed.get("note") or raw[:60],
        "payment_method": "upi" if parsed["is_upi"] else "cash",
        "date":           date.today().isoformat(),
        "qr_data":        raw,
        "source":         "qr",
    }
    return jsonify(parsed=parsed, transaction=txn_prefill), 200


@smart_bp.post("/categorise")
@jwt_required()
def categorise():
    """Auto-categorise a text string."""
    d    = request.get_json() or {}
    text = d.get("text", "")
    return jsonify(category=auto_categorise(text)), 200


# ─── Bank connectivity ─────────────────────────────────────────────────────────

@smart_bp.get("/bank/list")
@jwt_required()
def bank_list():
    """Return list of supported banks."""
    return jsonify(banks=MOCK_BANKS), 200


@smart_bp.post("/bank/connect")
@jwt_required()
def bank_connect():
    """
    Simulate bank OAuth / AA consent.
    In production: redirect to Setu AA / Finvu / Plaid OAuth here.
    """
    d       = request.get_json() or {}
    bank_id = d.get("bank_id", "")
    if bank_id not in MOCK_ACCOUNTS:
        return jsonify(error="Bank not supported"), 404

    accounts = MOCK_ACCOUNTS[bank_id]
    bank     = next(b for b in MOCK_BANKS if b["id"] == bank_id)
    return jsonify(
        connected = True,
        bank      = bank,
        accounts  = accounts,
        message   = f"Successfully connected to {bank['name']}",
    ), 200


@smart_bp.post("/bank/sync")
@jwt_required()
def bank_sync():
    """
    Pull transactions from connected bank and import them.
    Returns mock transactions; in production hits bank's transaction API.
    """
    user_id = get_jwt_identity()
    d       = request.get_json() or {}
    account_id = d.get("account_id", "")
    if not any(account["id"] == account_id for accounts in MOCK_ACCOUNTS.values() for account in accounts):
        return jsonify(error="Demo bank account not found"), 404

    # Serialize imports for this user so overlapping requests cannot import duplicates.
    user = db.session.execute(select(User.id).where(User.id == user_id).with_for_update()).scalar_one_or_none()
    if user is None:
        return jsonify(error="User not found"), 404

    imported = []
    skipped  = 0

    for t in MOCK_TXNS:
        txn_type = "income" if t["amount"] > 0 else "expense"
        amount   = abs(t["amount"])

        # Avoid duplicates by checking date+description+amount
        exists = Transaction.query.filter_by(
            user_id     = user_id,
            description = t["desc"],
            amount      = amount,
        ).filter(Transaction.date == date.fromisoformat(t["date"])).first()

        if exists:
            skipped += 1
            continue

        txn = Transaction(
            user_id        = user_id,
            type           = txn_type,
            amount         = amount,
            category       = t["cat"],
            description    = t["desc"],
            payment_method = "net_banking",
            date           = date.fromisoformat(t["date"]),
        )
        db.session.add(txn)
        imported.append(txn)

    # Notify user
    if imported:
        notif = Notification(
            user_id = user_id,
            type    = "bank_sync",
            title   = "Bank Sync Complete",
            message = f"Imported {len(imported)} transactions. {skipped} duplicates skipped.",
        )
        db.session.add(notif)
    db.session.commit()

    return jsonify(
        imported = len(imported),
        skipped  = skipped,
        transactions = [t.to_dict() for t in imported],
    ), 200
