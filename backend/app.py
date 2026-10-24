
import os
import re
import secrets
import hashlib
import mysql.connector

from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Flask, request, jsonify, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

from db import get_db_connection

app = Flask(__name__)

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


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
