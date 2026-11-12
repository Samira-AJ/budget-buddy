
from pathlib import Path

import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, classification_report


# -------------------------------------------------
# 1. Define file locations
# -------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent

DATASET_PATH = BASE_DIR / "data" / "expenses_training.csv"
MODEL_PATH = BASE_DIR / "models" / "category_model.joblib"


# -------------------------------------------------
# 2. Load the training dataset
# -------------------------------------------------

print("Loading expense training dataset...")

df = pd.read_csv(DATASET_PATH)

# Remove rows with missing values
df = df.dropna(subset=["expense_name", "category"])

# Remove duplicate examples
df = df.drop_duplicates(subset=["expense_name", "category"])

# Clean up extra whitespace
df["expense_name"] = df["expense_name"].astype(str).str.strip()
df["category"] = df["category"].astype(str).str.strip()

df = df[df["expense_name"] != ""]

EXPECTED_CATEGORIES = {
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

actual_categories = set(df["category"].unique())

if actual_categories != EXPECTED_CATEGORIES:
    raise ValueError(
        "Dataset categories do not match the application's categories.\n"
        f"Missing: {EXPECTED_CATEGORIES - actual_categories}\n"
        f"Unexpected: {actual_categories - EXPECTED_CATEGORIES}"
    )

print(f"Total expense examples: {len(df)}")
print(f"Total categories: {df['category'].nunique()}")


# -------------------------------------------------
# 3. Separate input text and target categories
# -------------------------------------------------

X = df["expense_name"]
y = df["category"]


# -------------------------------------------------
# 4. Split into training and testing datasets
# -------------------------------------------------

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print(f"Training examples: {len(X_train)}")
print(f"Testing examples: {len(X_test)}")


# -------------------------------------------------
# 5. Create the machine-learning pipeline
# -------------------------------------------------

model = Pipeline([
    (
        "tfidf",
        TfidfVectorizer(
            lowercase=True,
            ngram_range=(1, 2),
            sublinear_tf=True
        )
    ),
    (
        "classifier",
        LogisticRegression(
            max_iter=1000,
            class_weight="balanced"
        )
    )
])


# -------------------------------------------------
# 6. Train the model
# -------------------------------------------------

print("\nTraining AI expense categorization model...")

model.fit(X_train, y_train)

print("Model training completed!")


# -------------------------------------------------
# 7. Evaluate the model
# -------------------------------------------------

predictions = model.predict(X_test)

accuracy = accuracy_score(y_test, predictions)

print("\nMODEL EVALUATION")
print("----------------------------")
print(f"Accuracy: {accuracy * 100:.2f}%")

print("\nClassification Report:")
print(
    classification_report(
        y_test,
        predictions,
        zero_division=0
    )
)


# -------------------------------------------------
# 8. Train the final model on all available data
# -------------------------------------------------

model.fit(X, y)


# -------------------------------------------------
# 9. Save the trained model
# -------------------------------------------------

MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

joblib.dump(model, MODEL_PATH)

print(f"\nModel saved successfully to: {MODEL_PATH}")


# -------------------------------------------------
# 10. Test some example predictions
# -------------------------------------------------

test_expenses = [
    "Netflix subscription",
    "Uber ride to school",
    "Walmart grocery shopping",
    "University textbook",
    "Electricity payment",
    "Dental appointment",
    "New winter jacket",
    "Pizza delivery"
]

print("\nSAMPLE AI PREDICTIONS")
print("----------------------------")

for expense in test_expenses:
    predicted_category = model.predict([expense])[0]

    probabilities = model.predict_proba([expense])[0]
    confidence = max(probabilities) * 100

    print(
        f"{expense} -> {predicted_category} "
        f"(Model score: {confidence:.1f}%)"
    )

print("\nAI model training process finished!")
