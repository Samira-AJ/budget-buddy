# Budget Buddy

## Project Overview

Budget Buddy is an AI-assisted personal finance management application developed as part of the INFO 4290 capstone project at Kwantlen Polytechnic University.

The application helps users manage their expenses, set monthly budgets, monitor spending habits and make more informed financial decisions through machine learning and data analysis.

## Key Features

- User registration and authentication
- Personalized financial dashboard
- Expense management (add, edit, delete, search and filter)
- Monthly budget management
- AI-assisted expense categorization
- AI-powered budget forecasting
- In-app notifications and budget threshold alerts
- Global unread notification indicator
- Monthly spending overview
- Interactive charts and spending insights
- Midnight Emerald dark user interface

## Technology Stack

| Component          | Technology                             |
| ------------------ | -------------------------------------- |
| Frontend           | Ionic, Angular, TypeScript, HTML, SCSS |
| Backend            | Python, Flask                          |
| Database           | MySQL                                  |
| Machine Learning   | Scikit-learn, Pandas, NumPy, Joblib    |
| Data Visualization | Chart.js                               |
| System Integration | REST API                               |
| Development Tools  | VS Code, XAMPP, phpMyAdmin             |
| Version Control    | Git and GitHub                         |

## Project Structure

```text
budget-buddy/
├── backend/
│   ├── ai/
│   │   ├── data/
│   │   ├── models/
│   │   ├── predict.py
│   │   └─ train_model.py
│   ├── app.py
│   ├── db.py
│   ├── budget_forecast.py
│   ├── notification_service.py
│   └── requirements.txt
├── database/
│   └── schema.sql
├── src/
│   ├── app/
│   ├── assets/
│   ├── environments/
│   └── theme/
├── .gitignore
├── package.json
├── package-lock.json
├── requirements.txt
└── README.md
```

## Prerequisites

- Node.js and npm
- Python and pip
- MySQL or XAMPP
- Git

## Basic Installation

### 1. Clone the repository

```bash
git clone https://github.com/Samira-AJ/budget-buddy.git
cd budget-buddy
```

### 2. Install frontend dependencies

```bash
npm ci
```

### 3. Create a Python virtual environment

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### 4. Install backend dependencies

```bash
python -m pip install -r requirements.txt
```

### 5. Configure the database

- Start MySQL using XAMPP.
- Open phpMyAdmin.
- Import `database/schema.sql` into a fresh database environment.
- Configure the backend environment variables with your local MySQL credentials.

The provided SQL file contains the database structure without existing user accounts or financial records.

### 6. Run the backend

```bash
cd backend
python app.py
```

### 7. Run the frontend

Open a separate terminal from the project root:

```bash
npx ionic serve
```

Open the local application URL displayed in the terminal.

## Testing

The application can be tested by registering a new account and using the available features, including expense management, monthly budgets, notifications, AI categorization, forecasting and spending analysis.

## Security and Privacy

- User passwords are hashed using Scrypt.
- Database credentials are managed through environment variables.
- Sensitive configuration files are excluded from version control.
- Existing user financial records are not included in the database schema export.

## Current Limitations and Future Improvements

- Further improvement of AI expense categorization accuracy and spelling tolerance.
- Continued evaluation of budget forecasting accuracy.
- Additional accessibility and usability improvements.
- Production deployment and cloud database hosting.

## Project Status

Developed as a locally hosted academic capstone application for INFO 4290.

## Repository

[https://github.com/Samira-AJ/budget-buddy](https://github.com/Samira-AJ/budget-buddy)
