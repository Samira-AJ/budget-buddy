
from pathlib import Path

import joblib

# Locate the trained model
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "category_model.joblib"

# Load the model once when this module is imported
if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"AI model not found at {MODEL_PATH}. "
        "Run python ai/train_model.py first."
    )

model = joblib.load(MODEL_PATH)

VALID_CATEGORIES = {
    "Groceries",
    "Food & Dining",
    "Transportation",
    "Entertainment",
    "Education",
    "Utilities & Bills",
    "Shopping",
    "Health",
    "Other"
}


def predict_expense_category(expense_name):
    """
    Predict an expense category from its description.
    """

    if not isinstance(expense_name, str):
        raise ValueError("Expense name must be a string.")

    expense_name = expense_name.strip()

    if not expense_name:
        raise ValueError("Expense name cannot be empty.")

    if len(expense_name) > 100:
        raise ValueError(
            "Expense name cannot exceed 100 characters."
        )

    # Generate category prediction
    predicted_category = str(
        model.predict([expense_name])[0]
    )

    # Get model probability scores
    probabilities = model.predict_proba(
        [expense_name]
    )[0]

    confidence = float(max(probabilities))

    # Ensure the category matches the application
    if predicted_category not in VALID_CATEGORIES:
        raise ValueError(
            "The AI predicted an unsupported category."
        )

    return {
        "category": predicted_category,
        "confidence": round(confidence, 4)
    }
