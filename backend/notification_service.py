
from datetime import date, timedelta
from decimal import Decimal

VALID_NOTIFICATION_TYPES = {
    "budget",
    "spending",
    "activity",
    "insight"
}


# ==========================================
# CREATE NOTIFICATION
# ==========================================

def create_notification(
    cursor,
    user_id,
    title,
    message,
    notification_type,
    event_key=None
):
    if notification_type not in VALID_NOTIFICATION_TYPES:
        raise ValueError("Invalid notification type")

    cursor.execute(
        """
        INSERT INTO notifications
            (
                user_id,
                title,
                message,
                type,
                event_key
            )
        VALUES (%s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE id = id
        """,
        (
            user_id,
            title,
            message,
            notification_type,
            event_key
        )
    )


# ==========================================
# CHECK MONTHLY BUDGET STATUS
# ==========================================

def check_budget_alerts(cursor, user_id):

    today = date.today()
    current_month = today.replace(day=1)

    next_month = (
        current_month.replace(day=28)
        + timedelta(days=4)
    ).replace(day=1)

    month_key = current_month.strftime("%Y-%m")

    # Retrieve user's current monthly budget
    cursor.execute(
        """
        SELECT budget_amount
        FROM monthly_budgets
        WHERE user_id = %s
        AND budget_month = %s
        """,
        (user_id, current_month)
    )

    budget_row = cursor.fetchone()

    # No monthly budget has been created
    if budget_row is None:

        create_notification(
            cursor,
            user_id,
            "Monthly Budget Reminder",
            "Remember to set your monthly budget "
            "to keep track of your spending.",
            "budget",
            f"budget-reminder-{month_key}"
        )

        return

    budget = Decimal(str(budget_row["budget_amount"]))

    if budget <= 0:
        return

    # Calculate current monthly spending
    cursor.execute(
        """
        SELECT COALESCE(SUM(amount), 0) AS total_spent
        FROM expenses
        WHERE user_id = %s
        AND expense_date >= %s
        AND expense_date < %s
        AND expense_date <= %s
        """,
        (user_id, current_month, next_month, today)
    )

    spending_row = cursor.fetchone()

    spent = Decimal(str(spending_row["total_spent"]))

    percentage = (spent / budget) * 100

    # Budget exceeded
    if spent > budget:

        exceeded = spent - budget

        create_notification(
            cursor,
            user_id,
            "Budget Exceeded",
            f"You have exceeded your monthly budget "
            f"by CA${exceeded:,.2f}.",
            "budget",
            f"budget-exceeded-{month_key}"
        )

    # Budget fully used
    elif spent == budget:

        create_notification(
            cursor,
            user_id,
            "Budget Limit Reached",
            "You have used 100% of your monthly budget.",
            "budget",
            f"budget-limit-{month_key}"
        )

    # Budget warning
    elif percentage >= 80:

        create_notification(
            cursor,
            user_id,
            "Budget Warning",
            f"You have used {percentage:.1f}% "
            f"of your monthly budget.",
            "budget",
            f"budget-warning-{month_key}"
        )


# ==========================================
# AI FORECAST NOTIFICATIONS
# ==========================================

def create_forecast_notifications(
    cursor,
    user_id,
    forecast
):

    # Only generate notifications for valid forecasts
    if forecast.get("status") != "success":
        return

    forecast_month = forecast["forecast_month"]

    predicted = forecast["predicted_expenses"]

    month_label = date.fromisoformat(
        forecast_month + "-01"
    ).strftime("%B %Y")

    # Monthly spending insight
    create_notification(
        cursor,
        user_id,
        "Monthly Spending Insight",
        f"Your estimated spending for {month_label} "
        f"is CA${predicted:,.2f}, based on your "
        f"historical expenses.",
        "insight",
        f"forecast-insight-{forecast_month}"
    )

    # Generate alerts from existing forecast insights
    for insight in forecast.get("insights", []):

        insight_type = insight.get("type")

        if insight_type == "increasing_spending":

            create_notification(
                cursor,
                user_id,
                "Spending Alert",
                insight["message"],
                "spending",
                f"forecast-spending-{forecast_month}"
            )

        elif insight_type == "over_budget":

            create_notification(
                cursor,
                user_id,
                "Potential Budget Overrun",
                insight["message"],
                "budget",
                f"forecast-over-budget-{forecast_month}"
            )

