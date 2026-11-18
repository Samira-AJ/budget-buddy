
from datetime import date

import numpy as np
import pandas as pd

from sklearn.linear_model import LinearRegression

from db import get_db_connection


# ==========================================
# FORECAST CONFIGURATION
# ==========================================

CATEGORIES = [
    "Food & Dining",
    "Groceries",
    "Transportation",
    "Entertainment",
    "Education",
    "Utilities & Bills",
    "Shopping",
    "Health",
    "Other"
]

CATEGORY_COLORS = {
    "Food & Dining": "#557FC4",
    "Groceries": "#8ABF78",
    "Transportation": "#E4A44E",
    "Entertainment": "#9876C9",
    "Education": "#65B8CF",
    "Utilities & Bills": "#49A68F",
    "Shopping": "#D97991",
    "Health": "#C9B458",
    "Other": "#91A0B5"
}

FORECAST_MONTHS = 3
MAX_HISTORY_MONTHS = 12
MIN_REGRESSION_MONTHS = 3


# ==========================================
# RETRIEVE HISTORICAL EXPENSES
# ==========================================

def get_historical_expenses(user_id, current_month):

    history_start = (
        current_month - MAX_HISTORY_MONTHS
    ).start_time.date()

    cutoff = current_month.start_time.date()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                DATE_FORMAT(expense_date, '%Y-%m')
                    AS expense_month,
                category,
                SUM(amount) AS total_amount
            FROM expenses
            WHERE user_id = %s
              AND expense_date >= %s
              AND expense_date < %s
            GROUP BY expense_month, category
            ORDER BY expense_month ASC
            """,
            (user_id, history_start, cutoff)
        )

        return cursor.fetchall()

    finally:
        cursor.close()
        conn.close()


# ==========================================
# PREPARE MONTHLY DATA
# ==========================================

def prepare_monthly_data(rows, current_month):

    if not rows:
        return pd.DataFrame(columns=CATEGORIES)

    df = pd.DataFrame(rows)

    df["expense_month"] = pd.PeriodIndex(
        df["expense_month"],
        freq="M"
    )

    df["total_amount"] = df[
        "total_amount"
    ].astype(float)

    monthly_data = df.pivot_table(
        index="expense_month",
        columns="category",
        values="total_amount",
        aggfunc="sum",
        fill_value=0
    )

    # Include every completed calendar month
    # between the first record and last month.

    all_months = pd.period_range(
        start=monthly_data.index.min(),
        end=current_month - 1,
        freq="M"
    )

    monthly_data = monthly_data.reindex(
        index=all_months,
        columns=CATEGORIES,
        fill_value=0
    )

    return monthly_data.astype(float)


# ==========================================
# MACHINE LEARNING FORECAST
# ==========================================

def predict_expenses(values, months_ahead):

    values = np.asarray(values, dtype=float)

    history_count = len(values)

    if history_count == 0:
        return []

    # Use historical average when there is
    # insufficient data for Linear Regression.

    if history_count < MIN_REGRESSION_MONTHS:

        average = float(np.mean(values))

        return [
            round(max(0.0, average), 2)
            for _ in range(months_ahead)
        ]

    # Independent variable: month number
    X = np.arange(history_count).reshape(-1, 1)

    # Dependent variable: historical expenses
    y = values

    model = LinearRegression()

    model.fit(X, y)

    future_months = np.arange(
        history_count,
        history_count + months_ahead
    ).reshape(-1, 1)

    predictions = model.predict(future_months)

    # Prevent negative expense predictions.

    return [
        round(max(0.0, float(value)), 2)
        for value in predictions
    ]


# ==========================================
# RETRIEVE REFERENCE BUDGET
# ==========================================

def get_reference_budget(
    user_id,
    forecast_month,
    current_month
):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # First, check the forecast month's budget.

        cursor.execute(
            """
            SELECT budget_amount, budget_month
            FROM monthly_budgets
            WHERE user_id = %s
              AND budget_month = %s
            """,
            (
                user_id,
                forecast_month.start_time.date()
            )
        )

        budget = cursor.fetchone()

        if budget:
            return {
                "amount": float(budget["budget_amount"]),
                "month": str(forecast_month),
                "source": "saved_forecast_budget"
            }

        # Otherwise, use the current month's
        # budget as a reference assumption.

        cursor.execute(
            """
            SELECT budget_amount, budget_month
            FROM monthly_budgets
            WHERE user_id = %s
              AND budget_month = %s
            """,
            (
                user_id,
                current_month.start_time.date()
            )
        )

        budget = cursor.fetchone()

        if budget:
            return {
                "amount": float(budget["budget_amount"]),
                "month": str(current_month),
                "source": "current_month_reference"
            }

        return {
            "amount": None,
            "month": None,
            "source": "no_budget"
        }

    finally:
        cursor.close()
        conn.close()


# ==========================================
# GENERATE SMART SPENDING INSIGHTS
# ==========================================

def generate_insights(categories, predicted_total, budget):

    insights = []

    # Insight 1: Highest projected category

    if categories:

        highest = max(
            categories,
            key=lambda category: category["predicted"]
        )

        if highest["predicted"] > 0:

            insights.append({
                "type": "highest_category",
                "title": "Highest Spending Category",
                "message": (
                    f"{highest['name']} is projected "
                    f"to be your largest expense category "
                    f"at CA${highest['predicted']:,.2f}."
                )
            })

    # Insight 2: Largest projected increase

    increasing_categories = [
        category for category in categories
        if category["predicted"] > category["current"]
    ]

    if increasing_categories:

        largest_increase = max(
            increasing_categories,
            key=lambda category: (
                category["predicted"] - category["current"]
            )
        )

        increase = (
            largest_increase["predicted"]
            - largest_increase["current"]
        )

        insights.append({
            "type": "increasing_spending",
            "title": "Increasing Spending",
            "message": (
                f"{largest_increase['name']} expenses "
                f"are projected to increase by "
                f"CA${increase:,.2f} compared with "
                f"the last completed month."
            )
        })

    # Insight 3: Budget outlook

    if budget is None:

        insights.append({
            "type": "no_budget",
            "title": "Set a Monthly Budget",
            "message": (
                "Set a monthly budget to compare your "
                "forecasted expenses with your spending limit."
            )
        })

    else:

        remaining = round(budget - predicted_total, 2)

        if remaining >= 0:

            insights.append({
                "type": "within_budget",
                "title": "Budget Outlook",
                "message": (
                    f"Your projected expenses are "
                    f"CA${remaining:,.2f} below or equal "
                    f"to your reference monthly budget."
                )
            })

        else:

            insights.append({
                "type": "over_budget",
                "title": "Potential Budget Overrun",
                "message": (
                    f"Your projected expenses exceed "
                    f"your reference monthly budget by "
                    f"CA${abs(remaining):,.2f}."
                )
            })

    return insights


# ==========================================
# MAIN FORECAST FUNCTION
# ==========================================

def generate_forecast(user_id):

    current_month = pd.Period(
        date.today(),
        freq="M"
    )

    # Forecast next calendar month.

    forecast_month = current_month + 1

    rows = get_historical_expenses(
        user_id,
        current_month
    )

    monthly_data = prepare_monthly_data(
        rows,
        current_month
    )

    history_count = len(monthly_data)

    # Handle accounts without completed months.

    if history_count == 0:

        return {
            "status": "insufficient_data",
            "history_count": 0,
            "message": (
                "At least one completed month of "
                "expense history is required to "
                "generate a forecast."
            )
        }

    # Identify the forecasting method.

    if history_count < MIN_REGRESSION_MONTHS:

        method = "historical_average"

        method_label = "Historical Average"

    else:

        method = "linear_regression"

        method_label = "Linear Regression"

    # ======================================
    # HISTORICAL MONTHLY TOTALS
    # ======================================

    monthly_totals = monthly_data.sum(axis=1)

    historical_expenses = [
        {
            "month": str(month),
            "amount": round(float(amount), 2)
        }
        for month, amount in monthly_totals.items()
    ]

    previous_month_expenses = round(
        float(monthly_totals.iloc[-1]),
        2
    )

    # ======================================
    # CATEGORY PREDICTIONS
    # ======================================

    # Predict the current incomplete month
    # plus the next three months.

    prediction_steps = FORECAST_MONTHS + 1

    category_predictions = {}

    for category in CATEGORIES:

        category_predictions[category] = (
            predict_expenses(
                monthly_data[category].values,
                prediction_steps
            )
        )

    # ======================================
    # TOTAL MONTHLY FORECAST
    # ======================================

    forecast_expenses = []

    for index in range(prediction_steps):

        month = current_month + index

        total = round(
            sum(
                category_predictions[category][index]
                for category in CATEGORIES
            ),
            2
        )

        forecast_expenses.append({
            "month": str(month),
            "amount": total
        })

    # Index 0 is the current incomplete month.
    # Index 1 is next month's forecast.

    predicted_total = forecast_expenses[1]["amount"]

    # ======================================
    # NEXT MONTH'S CATEGORY BREAKDOWN
    # ======================================

    categories = []

    for category in CATEGORIES:

        current_amount = round(
            float(monthly_data[category].iloc[-1]),
            2
        )

        predicted_amount = (
            category_predictions[category][1]
        )

        percentage = (
            round(
                predicted_amount / predicted_total * 100,
                1
            )
            if predicted_total > 0
            else 0
        )

        categories.append({
            "name": category,
            "current": current_amount,
            "predicted": predicted_amount,
            "percentage": percentage,
            "color": CATEGORY_COLORS[category]
        })

    categories.sort(
        key=lambda category: category["predicted"],
        reverse=True
    )

    # ======================================
    # BUDGET COMPARISON
    # ======================================

    reference_budget = get_reference_budget(
        user_id,
        forecast_month,
        current_month
    )

    budget_amount = reference_budget["amount"]

    projected_remaining = (
        round(budget_amount - predicted_total, 2)
        if budget_amount is not None
        else None
    )

    budget_usage = (
        round(predicted_total / budget_amount * 100, 1)
        if budget_amount is not None and budget_amount > 0
        else None
    )

    spending_change = (
        round(
            (
                predicted_total - previous_month_expenses
            ) / previous_month_expenses * 100,
            1
        )
        if previous_month_expenses > 0
        else None
    )

    # ======================================
    # SMART INSIGHTS
    # ======================================

    insights = generate_insights(
        categories,
        predicted_total,
        budget_amount
    )

    # ======================================
    # FINAL API RESPONSE
    # ======================================

    return {
        "status": "success",
        "method": method,
        "method_label": method_label,
        "history_count": history_count,

        "forecast_month": str(forecast_month),

        "predicted_expenses": predicted_total,

        "previous_month_expenses": (
            previous_month_expenses
        ),

        "monthly_budget": budget_amount,
        "budget_source": reference_budget["source"],
        "budget_month": reference_budget["month"],

        "projected_remaining": projected_remaining,
        "budget_usage": budget_usage,
        "spending_change": spending_change,

        "historical_expenses": historical_expenses,
        "forecast_expenses": forecast_expenses,

        "categories": categories,
        "insights": insights
    }
