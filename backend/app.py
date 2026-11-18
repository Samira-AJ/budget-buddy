
import os
import re
import secrets
import hashlib
import mysql.connector

from datetime import datetime, date, timedelta, timezone
## import for expenses
from decimal import Decimal, InvalidOperation
from functools import wraps

from flask import Flask, request, jsonify, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

from db import get_db_connection
from budget_forecast import (
    generate_forecast,
    CATEGORY_COLORS
)
from ai.predict import predict_expense_category

from notification_service import (
    create_notification,
    check_budget_alerts,
    create_forecast_notifications
)
app = Flask(__name__)



@app.route("/api/predict-category", methods=["POST"])
def predict_category():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "A valid JSON object is required."
        }), 400

    expense_name = data.get("expense_name")

    try:
        prediction = predict_expense_category(
            expense_name
        )

        return jsonify({
            "success": True,
            "category": prediction["category"],
            "confidence": prediction["confidence"]
        }), 200

    except ValueError as error:
        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except Exception:
        app.logger.exception(
            "AI expense category prediction failed"
        )

        return jsonify({
            "success": False,
            "message": "Unable to predict expense category."
        }), 500

CORS(
    app,
    origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:8100")],
    supports_credentials=True
)

COOKIE_NAME = "budgetbuddy_session"
SESSION_DAYS = 7


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(user_id):
    token = secrets.token_urlsafe(32)
    expires = utc_now() + timedelta(days=SESSION_DAYS)

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO user_sessions (user_id, token_hash, expires_at)
            VALUES (%s, %s, %s)
            """,
            (user_id, hash_token(token), expires)
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()

    return token


def attach_cookie(response, token):
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=False,  # Local HTTP development only
        samesite="Lax",
        path="/"
    )
    return response


def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        token = request.cookies.get(COOKIE_NAME)

        if not token:
            return jsonify({"message": "Authentication required"}), 401

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            cursor.execute(
                """
                SELECT u.id, u.first_name, u.last_name, u.email
                FROM user_sessions s
                JOIN users u ON s.user_id = u.id
                WHERE s.token_hash = %s
                  AND s.expires_at > %s
                """,
                (hash_token(token), utc_now())
            )
            user = cursor.fetchone()
        finally:
            cursor.close()
            conn.close()

        if not user:
            return jsonify({"message": "Session expired or invalid"}), 401

        g.current_user = user
        return function(*args, **kwargs)

    return wrapper


@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}

    first_name = str(data.get("first_name") or "").strip()
    last_name = str(data.get("last_name") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = data.get("password")
    confirm_password = data.get("confirm_password")

    if (
        not first_name or not last_name or not email
        or not isinstance(password, str)
        or not isinstance(confirm_password, str)
    ):
        return jsonify({"message": "All fields are required"}), 400

    if len(first_name) > 100 or len(last_name) > 100:
        return jsonify({"message": "Name is too long"}), 400

    if len(email) > 255 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        return jsonify({"message": "Enter a valid email address"}), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password is too short. Please use at least 8 characters."
        }), 400

    if len(password) > 128:
        return jsonify({
            "message": "Password cannot exceed 128 characters."
        }), 400

    if password != confirm_password:
        return jsonify({"message": "Passwords do not match"}), 400

    password_hash = generate_password_hash(password, method="scrypt")

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO users (first_name, last_name, email, password_hash)
            VALUES (%s, %s, %s, %s)
            """,
            (first_name, last_name, email, password_hash)
        )
        conn.commit()
    except mysql.connector.IntegrityError:
        conn.rollback()
        return jsonify({"message": "Email is already registered"}), 409
    finally:
        cursor.close()
        conn.close()

    return jsonify({"message": "Account created successfully"}), 201


@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email") or "").strip().lower()
    password = data.get("password")

    if not email or not isinstance(password, str):
        return jsonify({"message": "Email and password are required"}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id, first_name, last_name, email, password_hash
            FROM users WHERE email = %s
            """,
            (email,)
        )
        user = cursor.fetchone()
    finally:
        cursor.close()
        conn.close()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"message": "Invalid email or password"}), 401

    token = create_session(user["id"])

    response = jsonify({
        "message": "Login successful",
        "user": {
            "id": user["id"],
            "first_name": user["first_name"],
            "last_name": user["last_name"],
            "email": user["email"]
        }
    })

    return attach_cookie(response, token)


@app.get("/api/me")
@login_required
def get_profile():
    return jsonify({"user": g.current_user})


@app.post("/api/logout")
@login_required
def logout():
    token = request.cookies.get(COOKIE_NAME)

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            "DELETE FROM user_sessions WHERE token_hash = %s",
            (hash_token(token),)
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()

    response = jsonify({"message": "Logged out successfully"})
    response.delete_cookie(COOKIE_NAME, path="/")
    return response

## Code fr expenses

# ==========================================
# EXPENSE MANAGEMENT
# ==========================================

EXPENSE_CATEGORIES = {
    "Food & Dining",
    "Groceries",
    "Transportation",
    "Entertainment",
    "Education",
    "Utilities & Bills",
    "Shopping",
    "Health",
    "Other"
}


def format_expense(row):
    """Convert a database expense into JSON-friendly data."""
    return {
        "id": row["id"],
        "expense_name": row["expense_name"],
        "amount": float(row["amount"]),
        "category": row["category"],
        "expense_date": row["expense_date"].isoformat(),
        "notes": row["notes"],
        "created_at": row["created_at"].isoformat()
    }


@app.post("/api/expenses")
@login_required
def add_expense():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid JSON request"}), 400

    expense_name = data.get("expense_name")
    category = data.get("category")
    expense_date = data.get("expense_date")
    notes = data.get("notes", "")

    # Validate expense name
    if not isinstance(expense_name, str) or not expense_name.strip():
        return jsonify({"message": "Expense name is required"}), 400

    expense_name = expense_name.strip()

    if len(expense_name) > 100:
        return jsonify({"message": "Expense name is too long"}), 400

    # Validate amount using Decimal for financial accuracy
    try:
        amount = Decimal(str(data.get("amount")))
    except (InvalidOperation, TypeError, ValueError):
        return jsonify({"message": "Enter a valid amount"}), 400

    if (
        not amount.is_finite()
        or amount <= 0
        or amount > Decimal("99999999.99")
        or amount.as_tuple().exponent < -2
    ):
        return jsonify({
            "message": "Amount must be positive with at most two decimal places"
        }), 400

    # Validate category
    if category not in EXPENSE_CATEGORIES:
        return jsonify({"message": "Select a valid category"}), 400

    # Validate date
    try:
        parsed_date = date.fromisoformat(expense_date)
    except (TypeError, ValueError):
        return jsonify({"message": "Enter a valid expense date"}), 400

    # Validate optional notes
    if notes is None:
        notes = ""

    if not isinstance(notes, str) or len(notes) > 500:
        return jsonify({"message": "Notes cannot exceed 500 characters"}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            INSERT INTO expenses
                (user_id, expense_name, amount, category, expense_date, notes)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                g.current_user["id"],
                expense_name,
                str(amount),
                category,
                parsed_date,
                notes.strip()
            )
        )

        expense_id = cursor.lastrowid

        # Generate expense notification
        create_notification(
            cursor,
            g.current_user["id"],
            "Expense Recorded",
            f"Your expense '{expense_name}' of "
            f"CA${amount:,.2f} has been successfully recorded.",
            "activity",
            f"expense-recorded-{expense_id}"
        )

        # Check monthly budget status
        check_budget_alerts(
            cursor,
            g.current_user["id"]
        )

        conn.commit()

        cursor.execute(
            """
            SELECT id, expense_name, amount, category,
                   expense_date, notes, created_at
            FROM expenses
            WHERE id = %s AND user_id = %s
            """,
            (expense_id, g.current_user["id"])
        )

        saved_expense = cursor.fetchone()

    except mysql.connector.Error:
        conn.rollback()
        app.logger.exception("Failed to save expense")
        return jsonify({"message": "Unable to save expense"}), 500

    finally:
        cursor.close()
        conn.close()

    return jsonify({
        "message": "Expense saved successfully",
        "expense": format_expense(saved_expense)
    }), 201


@app.get("/api/expenses")
@login_required
def get_expenses():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id, expense_name, amount, category,
                   expense_date, notes, created_at
            FROM expenses
            WHERE user_id = %s
            ORDER BY expense_date DESC, id DESC
            """,
            (g.current_user["id"],)
        )

        rows = cursor.fetchall()

    finally:
        cursor.close()
        conn.close()

    return jsonify({
        "expenses": [format_expense(row) for row in rows]
    }), 200


@app.get("/api/expenses/summary")
@login_required
def get_expense_summary():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS expense_count,
                COALESCE(SUM(amount), 0) AS total_amount
            FROM expenses
            WHERE user_id = %s
            """,
            (g.current_user["id"],)
        )

        summary = cursor.fetchone()

    finally:
        cursor.close()
        conn.close()

    return jsonify({
        "expense_count": summary["expense_count"],
        "total_amount": float(summary["total_amount"])
    }), 200

## end of code for expenses


# ==========================================
# DELETE EXPENSE
# ==========================================


@app.delete("/api/expenses/<int:expense_id>")
@login_required
def delete_expense(expense_id):

    user_id = g.current_user["id"]

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:

        # Retrieve expense details before deleting
        cursor.execute(
            """
            SELECT expense_name, amount
            FROM expenses
            WHERE id = %s AND user_id = %s
            """,
            (expense_id, user_id)
        )

        expense = cursor.fetchone()

        if expense is None:
            return jsonify({
                "message": "Expense not found"
            }), 404

        cursor.execute(
            """
            DELETE FROM expenses
            WHERE id = %s AND user_id = %s
            """,
            (expense_id, user_id)
        )

        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({
                "message": "Expense not found"
            }), 404

        # Generate deletion notification
        create_notification(
            cursor,
            user_id,
            "Expense Deleted",
            f"Your expense '{expense['expense_name']}' "
            f"of CA${expense['amount']:,.2f} "
            f"has been deleted successfully.",
            "activity"
        )

        check_budget_alerts(cursor, user_id)

        conn.commit()

        return jsonify({
            "message": "Expense deleted successfully"
        }), 200

    except mysql.connector.Error:

        conn.rollback()

        app.logger.exception(
            "Failed to delete expense"
        )

        return jsonify({
            "message": "Unable to delete expense"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# UPDATE EXPENSE
# ==========================================

@app.put("/api/expenses/<int:expense_id>")
@login_required
def update_expense(expense_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid JSON request"}), 400

    expense_name = data.get("expense_name")
    category = data.get("category")
    expense_date = data.get("expense_date")
    notes = data.get("notes", "")

    if not isinstance(expense_name, str) or not expense_name.strip():
        return jsonify({"message": "Expense name is required"}), 400

    expense_name = expense_name.strip()

    if len(expense_name) > 100:
        return jsonify({"message": "Expense name is too long"}), 400

    try:
        amount = Decimal(str(data.get("amount")))
    except (InvalidOperation, TypeError, ValueError):
        return jsonify({"message": "Enter a valid amount"}), 400

    if (
        not amount.is_finite()
        or amount <= 0
        or amount > Decimal("99999999.99")
        or amount.as_tuple().exponent < -2
    ):
        return jsonify({
            "message": "Enter a positive amount with at most two decimal places"
        }), 400

    if category not in EXPENSE_CATEGORIES:
        return jsonify({"message": "Select a valid category"}), 400

    try:
        parsed_date = date.fromisoformat(expense_date)
    except (TypeError, ValueError):
        return jsonify({"message": "Enter a valid expense date"}), 400

    if notes is None:
        notes = ""

    if not isinstance(notes, str) or len(notes) > 500:
        return jsonify({"message": "Notes cannot exceed 500 characters"}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            UPDATE expenses
            SET expense_name = %s,
                amount = %s,
                category = %s,
                expense_date = %s,
                notes = %s
            WHERE id = %s AND user_id = %s
            """,
            (
                expense_name,
                str(amount),
                category,
                parsed_date,
                notes.strip(),
                expense_id,
                g.current_user["id"]
            )
        )

        if cursor.rowcount == 0:
            cursor.execute(
                """
                SELECT id FROM expenses
                WHERE id = %s AND user_id = %s
                """,
                (expense_id, g.current_user["id"])
            )

            if cursor.fetchone() is None:
                return jsonify({"message": "Expense not found"}), 404

        # Generate expense update notification
        create_notification(
            cursor,
            g.current_user["id"],
            "Expense Updated",
            f"Your expense '{expense_name}' has been "
            f"updated successfully to CA${amount:,.2f}.",
            "activity"
        )

        # Check monthly budget status
        check_budget_alerts(
            cursor,
            g.current_user["id"]
        )

        conn.commit()

        return jsonify({
            "message": "Expense updated successfully"
        }), 200

    except mysql.connector.Error:
        conn.rollback()
        app.logger.exception("Failed to update expense")

        return jsonify({
            "message": "Unable to update expense"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# MONTHLY BUDGET MANAGEMENT
# ==========================================

def parse_budget_month(value):
    """Validate YYYY-MM and return the first day of that month."""
    if not isinstance(value, str):
        return None

    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
        return None

    try:
        return date.fromisoformat(value + "-01")
    except ValueError:
        return None


@app.get("/api/budgets/monthly")
@login_required
def get_monthly_budget():
    month = request.args.get("month")
    budget_month = parse_budget_month(month)

    if budget_month is None:
        return jsonify({
            "message": "Month must be in YYYY-MM format"
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id, budget_month, budget_amount
            FROM monthly_budgets
            WHERE user_id = %s AND budget_month = %s
            """,
            (g.current_user["id"], budget_month)
        )

        budget = cursor.fetchone()

        if budget is None:
            return jsonify({
                "budget": None
            }), 200

        return jsonify({
            "budget": {
                "id": budget["id"],
                "budget_month": budget["budget_month"].strftime("%Y-%m"),
                "budget_amount": float(budget["budget_amount"])
            }
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Failed to retrieve monthly budget")
        return jsonify({
            "message": "Unable to retrieve monthly budget"
        }), 500

    finally:
        cursor.close()
        conn.close()


@app.put("/api/budgets/monthly")
@login_required
def save_monthly_budget():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Invalid JSON request"
        }), 400

    budget_month = parse_budget_month(data.get("month"))

    if budget_month is None:
        return jsonify({
            "message": "Month must be in YYYY-MM format"
        }), 400

    try:
        amount = Decimal(str(data.get("budget_amount")))
    except (InvalidOperation, TypeError, ValueError):
        return jsonify({
            "message": "Enter a valid budget amount"
        }), 400

    if (
        not amount.is_finite()
        or amount <= 0
        or amount > Decimal("99999999.99")
        or amount.as_tuple().exponent < -2
    ):
        return jsonify({
            "message": "Budget must be positive and have at most two decimal places"
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Check whether a budget already exists
        cursor.execute(
            """
            SELECT id, budget_amount
            FROM monthly_budgets
            WHERE user_id = %s
            AND budget_month = %s
            """,
            (
                g.current_user["id"],
                budget_month
            )
        )

        existing_budget = cursor.fetchone()

        cursor.execute(
            """
            INSERT INTO monthly_budgets
                (user_id, budget_month, budget_amount)
            VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE
                budget_amount = VALUES(budget_amount)
            """,
            (
                g.current_user["id"],
                budget_month,
                str(amount)
            )
        )

        # Generate monthly budget notification
        month_label = budget_month.strftime("%B %Y")

        if existing_budget is None:

            create_notification(
                cursor,
                g.current_user["id"],
                "Budget Created",
                f"Your monthly budget of CA${amount:,.2f} "
                f"for {month_label} has been created.",
                "activity"
            )

        elif existing_budget["budget_amount"] != amount:

            create_notification(
                cursor,
                g.current_user["id"],
                "Budget Update",
                f"Your monthly budget for {month_label} "
                f"has been updated to CA${amount:,.2f}.",
                "activity"
            )

        # Check whether the current budget requires alerts
        check_budget_alerts(
            cursor,
            g.current_user["id"]
        )

        conn.commit()

        return jsonify({
            "message": "Monthly budget saved successfully",
            "budget": {
                "budget_month": budget_month.strftime("%Y-%m"),
                "budget_amount": float(amount)
            }
        }), 200

    except mysql.connector.Error:
        conn.rollback()
        app.logger.exception("Failed to save monthly budget")

        return jsonify({
            "message": "Unable to save monthly budget"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# AI BUDGET FORECASTING
# ==========================================


@app.get("/api/forecast")
@login_required
def get_budget_forecast():

    try:

        user_id = g.current_user["id"]

        forecast = generate_forecast(user_id)

        # Generate notifications for successful forecasts
        if forecast.get("status") == "success":

            conn = None
            cursor = None

            try:

                conn = get_db_connection()
                cursor = conn.cursor(dictionary=True)

                create_forecast_notifications(
                    cursor,
                    user_id,
                    forecast
                )

                conn.commit()

            except Exception:

                if conn is not None:
                    conn.rollback()

                app.logger.exception(
                    "Failed to generate forecast notifications"
                )

            finally:

                if cursor is not None:
                    cursor.close()

                if conn is not None:
                    conn.close()

        return jsonify(forecast), 200

    except Exception:

        app.logger.exception(
            "Failed to generate budget forecast"
        )

        return jsonify({
            "message": "Unable to generate budget forecast"
        }), 500



# ==========================================
# NOTIFICATION MANAGEMENT
# ==========================================

@app.get("/api/notifications")
@login_required
def get_notifications():

    user_id = g.current_user["id"]

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:

        # Generate relevant budget alerts
        check_budget_alerts(cursor, user_id)

        conn.commit()

        # Retrieve user's notifications
        cursor.execute(
            """
            SELECT
                id,
                title,
                message,
                type,
                is_read,
                created_at
            FROM notifications
            WHERE user_id = %s
            ORDER BY created_at DESC, id DESC
            """,
            (user_id,)
        )

        rows = cursor.fetchall()

        notifications = [
            {
                "id": row["id"],
                "title": row["title"],
                "message": row["message"],
                "type": row["type"],
                "is_read": bool(row["is_read"]),
                "created_at": row["created_at"].isoformat()
            }
            for row in rows
        ]

        unread_count = sum(
            1 for item in notifications
            if not item["is_read"]
        )

        return jsonify({
            "notifications": notifications,
            "unread_count": unread_count
        }), 200

    except mysql.connector.Error:

        conn.rollback()

        app.logger.exception(
            "Failed to retrieve notifications"
        )

        return jsonify({
            "message": "Unable to retrieve notifications"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# MARK INDIVIDUAL NOTIFICATION AS READ
# ==========================================

@app.put("/api/notifications/<int:notification_id>/read")
@login_required
def mark_notification_as_read(notification_id):

    user_id = g.current_user["id"]

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT id
            FROM notifications
            WHERE id = %s AND user_id = %s
            """,
            (notification_id, user_id)
        )

        if cursor.fetchone() is None:
            return jsonify({
                "message": "Notification not found"
            }), 404

        cursor.execute(
            """
            UPDATE notifications
            SET is_read = 1
            WHERE id = %s
            AND user_id = %s
            """,
            (notification_id, user_id)
        )

        conn.commit()

        return jsonify({
            "message": "Notification marked as read"
        }), 200

    except mysql.connector.Error:

        conn.rollback()

        app.logger.exception(
            "Failed to update notification"
        )

        return jsonify({
            "message": "Unable to update notification"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# MARK ALL NOTIFICATIONS AS READ
# ==========================================

@app.put("/api/notifications/read-all")
@login_required
def mark_all_notifications_as_read():

    user_id = g.current_user["id"]

    conn = get_db_connection()
    cursor = conn.cursor()

    try:

        cursor.execute(
            """
            UPDATE notifications
            SET is_read = 1
            WHERE user_id = %s
            AND is_read = 0
            """,
            (user_id,)
        )

        updated_count = cursor.rowcount

        conn.commit()

        return jsonify({
            "message": "All notifications marked as read",
            "updated_count": updated_count
        }), 200

    except mysql.connector.Error:

        conn.rollback()

        app.logger.exception(
            "Failed to update notifications"
        )

        return jsonify({
            "message": "Unable to update notifications"
        }), 500

    finally:
        cursor.close()
        conn.close()


# ==========================================
# MONTHLY SPENDING OVERVIEW
# ==========================================

@app.get("/api/spending-overview")
@login_required
def get_spending_overview():

    # Validate the selected month.
    selected_month = request.args.get("month")

    month_start = parse_budget_month(
        selected_month
    )

    if month_start is None:

        return jsonify({
            "message": "Month must be in YYYY-MM format"
        }), 400

    today = date.today()
    current_month = today.replace(day=1)

    # Prevent selecting future months.
    if month_start > current_month:

        return jsonify({
            "message": "Please select a current or previous month."
        }), 400

    user_id = g.current_user["id"]

    # Calculate the beginning of the next month.
    if month_start.month == 12:

        month_end = date(
            month_start.year + 1,
            1,
            1
        )

    else:

        month_end = date(
            month_start.year,
            month_start.month + 1,
            1
        )

    # Exclude future-dated expenses.
    spending_cutoff = min(
        month_end,
        today + timedelta(days=1)
    )

    days_elapsed = (
        spending_cutoff - month_start
    ).days

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:

        # ======================================
        # RETRIEVE EXPENSES BY CATEGORY
        # ======================================

        cursor.execute(
            """
            SELECT
                category,
                SUM(amount) AS total_amount,
                COUNT(*) AS expense_count
            FROM expenses
            WHERE user_id = %s
              AND expense_date >= %s
              AND expense_date < %s
            GROUP BY category
            """,
            (
                user_id,
                month_start,
                spending_cutoff
            )
        )

        rows = cursor.fetchall()

        category_totals = {
            row["category"]: row["total_amount"]
            for row in rows
        }

        total_expenses = sum(
            category_totals.values(),
            Decimal("0.00")
        )

        transaction_count = sum(
            row["expense_count"]
            for row in rows
        )

        # ======================================
        # CATEGORY BREAKDOWN
        # ======================================

        categories = []

        for category in sorted(
            EXPENSE_CATEGORIES | set(category_totals)
        ):

            amount = category_totals.get(
                category,
                Decimal("0.00")
            )

            percentage = (
                round(
                    float(amount / total_expenses * 100),
                    1
                )
                if total_expenses > 0
                else 0
            )

            categories.append({
                "name": category,
                "amount": float(amount),
                "percentage": percentage,
                "color": CATEGORY_COLORS.get(
                    category,
                    "#91A0B5"
                )
            })

        categories.sort(
            key=lambda item: item["amount"],
            reverse=True
        )

        # ======================================
        # RETRIEVE SELECTED MONTH'S BUDGET
        # ======================================

        cursor.execute(
            """
            SELECT budget_amount
            FROM monthly_budgets
            WHERE user_id = %s
              AND budget_month = %s
            """,
            (
                user_id,
                month_start
            )
        )

        budget_row = cursor.fetchone()

        monthly_budget = (
            budget_row["budget_amount"]
            if budget_row
            else None
        )

        remaining_budget = (
            round(
                monthly_budget - total_expenses,
                2
            )
            if monthly_budget is not None
            else None
        )

        budget_usage = (
            round(
                float(
                    total_expenses / monthly_budget * 100
                ),
                1
            )
            if monthly_budget is not None
            and monthly_budget > 0
            else None
        )

        # ======================================
        # AVERAGE DAILY SPENDING
        # ======================================

        average_daily_spending = (
            round(
                total_expenses / days_elapsed,
                2
            )
            if days_elapsed > 0
            else Decimal("0.00")
        )

        # ======================================
        # MONTHLY SPENDING INSIGHTS
        # ======================================

        insights = []

        active_categories = [
            item for item in categories
            if item["amount"] > 0
        ]

        if active_categories:

            highest = active_categories[0]

            insights.append({
                "type": "highest_category",
                "title": "Highest Spending Category",
                "message": (
                    f"You spent CA${highest['amount']:,.2f} "
                    f"on {highest['name']}, accounting for "
                    f"{highest['percentage']}% of your "
                    f"monthly expenses."
                )
            })

            insights.append({
                "type": "average_daily",
                "title": "Average Daily Spending",
                "message": (
                    f"Your average daily spending was "
                    f"CA${average_daily_spending:,.2f}."
                )
            })

            if len(active_categories) > 1:

                lowest = active_categories[-1]

                insights.append({
                    "type": "lowest_category",
                    "title": "Lowest Spending Category",
                    "message": (
                        f"You spent the least on "
                        f"{lowest['name']}, with a total "
                        f"of CA${lowest['amount']:,.2f} "
                        f"among categories with expenses."
                    )
                })

        # ======================================
        # MONTHLY BUDGET STATUS
        # ======================================

        if monthly_budget is None:

            insights.append({
                "type": "no_budget",
                "title": "No Monthly Budget",
                "message": (
                    "A monthly budget was not set "
                    "for this period."
                )
            })

        elif remaining_budget < 0:

            insights.append({
                "type": "over_budget",
                "title": "Budget Exceeded",
                "message": (
                    f"Your recorded expenses exceeded "
                    f"your monthly budget by "
                    f"CA${abs(remaining_budget):,.2f}."
                )
            })

        else:

            insights.append({
                "type": "within_budget",
                "title": "Monthly Budget Status",
                "message": (
                    f"You used {budget_usage}% of your "
                    f"monthly budget, leaving "
                    f"CA${remaining_budget:,.2f}."
                )
            })

        # ======================================
        # FINAL API RESPONSE
        # ======================================

        return jsonify({

            "status": "success",

            "month": selected_month,

            "month_label": month_start.strftime(
                "%B %Y"
            ),

            "total_expenses": float(total_expenses),

            "transaction_count": transaction_count,

            "monthly_budget": (
                float(monthly_budget)
                if monthly_budget is not None
                else None
            ),

            "remaining_budget": (
                float(remaining_budget)
                if remaining_budget is not None
                else None
            ),

            "budget_usage": budget_usage,

            "average_daily_spending": float(
                average_daily_spending
            ),

            "days_elapsed": days_elapsed,

            "categories": categories,

            "insights": insights

        }), 200

    except mysql.connector.Error:

        app.logger.exception(
            "Failed to retrieve spending overview"
        )

        return jsonify({
            "message": "Unable to retrieve spending overview"
        }), 500

    finally:

        cursor.close()
        conn.close()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
