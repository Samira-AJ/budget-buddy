
import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../services/auth';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonCard,
  IonCardContent,
  IonButton,
  IonModal,
  IonInput
} from '@ionic/angular';

interface Expense {
  id: number;
  expense_name: string;
  amount: number;
  category: string;
  expense_date: string;
  notes: string | null;
  created_at: string;
}

interface MonthlyBudget {
  id: number;
  budget_month: string;
  budget_amount: number;
}


interface CategorySpending {
  category: string;
  amount: number;
  percentage: number;
}


@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonCard,
    IonCardContent,
    IonButton,
    IonModal,
    IonInput
  ]
})
export class DashboardPage implements OnInit {

  // ========================================
  // API ENDPOINTS
  // ========================================

  private apiUrl =
    'http://localhost:5000/api/expenses';

  private budgetApiUrl =
    'http://localhost:5000/api/budgets/monthly';

  // ========================================
  // USER PROFILE
  // ========================================

  firstName = '';

  // ========================================
  // MONTHLY BUDGET AND SPENDING
  // ========================================

  currentMonth = this.getCurrentMonth();

  monthlyExpenses = 0;
  monthlyBudget: number | null = null;

  budgetRemaining = 0;
  budgetPercentage = 0;

  isLoadingBudget = false;
  budgetError = '';

  get currentMonthLabel(): string {
    const [year, month] = this.currentMonth
      .split('-')
      .map(Number);

    return new Date(year, month - 1, 1)
      .toLocaleDateString('en-CA', {
        month: 'long',
        year: 'numeric'
      });
  }

  categorySpending: CategorySpending[] = [];

  
calculateCategorySpending(expenses: Expense[]) {

  // Only include expenses from the current month.
  const monthlyExpenses = expenses.filter(expense =>
    expense.expense_date.startsWith(this.currentMonth)
  );

  // Group expenses by category.
  const categoryTotals: Record<string, number> = {};

  monthlyExpenses.forEach(expense => {

    const category = expense.category || 'Other';
    const amount = Number(expense.amount);

    categoryTotals[category] =
      (categoryTotals[category] || 0) + amount;

  });

  // Calculate percentage of total monthly spending.
  const totalSpent = monthlyExpenses.reduce(
    (total, expense) => total + Number(expense.amount),
    0
  );

  this.categorySpending = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalSpent > 0
        ? (amount / totalSpent) * 100
        : 0
    }))
    .sort((a, b) => b.amount - a.amount);

}


  // ========================================
  // BUDGET MODAL
  // ========================================

  isBudgetModalOpen = false;
  budgetInput: number | null = null;
  isSavingBudget = false;

  // ========================================
  // RECENT EXPENSES
  // ========================================

  recentExpenses: Expense[] = [];

  isLoadingExpenses = false;
  expenseError = '';

  // ========================================
  // CONSTRUCTOR
  // ========================================

  constructor(
    private authService: AuthService,
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private http: HttpClient
  ) {}

  // ========================================
  // INITIALIZATION
  // ========================================

  ngOnInit() {
    this.authService.getProfile().subscribe({
      next: (response) => {
        this.ngZone.run(() => {
          this.firstName = response.user.first_name;
          this.cdr.detectChanges();
        });
      },

      error: (error) => {
        console.error(
          'Unable to load user profile:',
          error
        );

        if (error.status === 401) {
          this.router.navigate(['/login']);
        }
      }
    });
  }

  // Refresh Dashboard whenever opened.
  ionViewWillEnter() {
    this.currentMonth = this.getCurrentMonth();

    this.loadRecentExpenses();
    this.loadMonthlyBudget();
  }

  // ========================================
  // CURRENT MONTH
  // ========================================

  getCurrentMonth(): string {
    const today = new Date();

    const year = today.getFullYear();

    const month = String(
      today.getMonth() + 1
    ).padStart(2, '0');

    return `${year}-${month}`;
  }

  // ========================================
  // LOAD EXPENSES FROM MYSQL
  // ========================================

  async loadRecentExpenses() {
    this.isLoadingExpenses = true;
    this.expenseError = '';

    this.cdr.detectChanges();

    try {
      const response = await firstValueFrom(
        this.http.get<{ expenses: Expense[] }>(
          this.apiUrl,
          { withCredentials: true }
        )
      );

      this.ngZone.run(() => {

        const expenses = response.expenses || [];

        // Calculate expenses for current month.
        const monthlyExpensesList = expenses.filter(
          expense => {
            return expense.expense_date
              .startsWith(this.currentMonth);
          }
        );

        this.monthlyExpenses =
          monthlyExpensesList.reduce(
            (total, expense) =>
              total + Number(expense.amount),
            0
          );

        // Calculate category spending for the overview.
        this.calculateCategorySpending(expenses);

        // Recalculate remaining budget.
        this.calculateBudget();

        // Display three most recent expenses.
        this.recentExpenses = [...expenses]
          .sort((a, b) => {

            const dateComparison =
              b.expense_date.localeCompare(
                a.expense_date
              );

            return dateComparison !== 0
              ? dateComparison
              : b.id - a.id;
          })
          .slice(0, 3);

        this.isLoadingExpenses = false;

        this.cdr.detectChanges();
      });

    } catch (error: any) {

      console.error(
        'Unable to load recent expenses:',
        error
      );

      this.ngZone.run(() => {

        this.expenseError =
          error.status === 401
            ? 'Your session has expired. Please log in again.'
            : 'Unable to load recent expenses. Please try again.';

        this.isLoadingExpenses = false;

        this.cdr.detectChanges();
      });
    }
  }

  // ========================================
  // LOAD MONTHLY BUDGET FROM MYSQL
  // ========================================

  async loadMonthlyBudget() {

    this.isLoadingBudget = true;
    this.budgetError = '';

    try {

      const response = await firstValueFrom(
        this.http.get<{
          budget: MonthlyBudget | null;
        }>(
          `${this.budgetApiUrl}?month=${this.currentMonth}`,
          { withCredentials: true }
        )
      );

      this.ngZone.run(() => {

        this.monthlyBudget =
          response.budget !== null
            ? Number(response.budget.budget_amount)
            : null;

        this.calculateBudget();

        this.isLoadingBudget = false;

        this.cdr.detectChanges();
      });

    } catch (error) {

      console.error(
        'Unable to load monthly budget:',
        error
      );

      this.ngZone.run(() => {

        this.budgetError =
          'Unable to load your monthly budget.';

        this.isLoadingBudget = false;

        this.cdr.detectChanges();
      });
    }
  }

  // ========================================
  // CALCULATE BUDGET COMPARISON
  // ========================================

  calculateBudget() {

    if (
      this.monthlyBudget === null ||
      this.monthlyBudget <= 0
    ) {
      this.budgetRemaining = 0;
      this.budgetPercentage = 0;
      return;
    }

    // Budget minus total monthly expenses.
    this.budgetRemaining =
      this.monthlyBudget - this.monthlyExpenses;

    // Percentage of budget already spent.
    this.budgetPercentage =
      (this.monthlyExpenses / this.monthlyBudget) * 100;
  }

  // ========================================
  // OPEN BUDGET MODAL
  // ========================================

  openBudgetModal() {

    this.budgetInput = this.monthlyBudget;

    this.isBudgetModalOpen = true;
  }

  // ========================================
  // CLOSE BUDGET MODAL
  // ========================================

  closeBudgetModal() {

    if (this.isSavingBudget) {
      return;
    }

    this.isBudgetModalOpen = false;
  }

  // ========================================
  // SAVE OR UPDATE MONTHLY BUDGET
  // ========================================

  async saveMonthlyBudget() {

    const amount = Number(this.budgetInput);

    // Validate the amount before sending to Flask.
    if (
      this.budgetInput === null ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 99999999.99 ||
      Math.round(amount * 100) !== amount * 100
    ) {
      alert(
        'Please enter a valid positive budget amount with up to two decimal places.'
      );
      return;
    }

    if (this.isSavingBudget) {
      return;
    }

    this.isSavingBudget = true;

    try {

      const response = await firstValueFrom(
        this.http.put<{
          message: string;
          budget: {
            budget_month: string;
            budget_amount: number;
          };
        }>(
          this.budgetApiUrl,
          {
            month: this.currentMonth,
            budget_amount: amount
          },
          { withCredentials: true }
        )
      );

      this.ngZone.run(() => {

        // Update Dashboard using saved value.
        this.monthlyBudget =
          Number(response.budget.budget_amount);

        // Refresh remaining budget and percentage.
        this.calculateBudget();

        // Close modal.
        this.isSavingBudget = false;
        this.isBudgetModalOpen = false;

        this.cdr.detectChanges();
      });

    } catch (error) {

      console.error(
        'Unable to save monthly budget:',
        error
      );

      this.ngZone.run(() => {

        this.isSavingBudget = false;

        this.cdr.detectChanges();
      });

      alert(
        'Unable to save your monthly budget. Please try again.'
      );
    }
  }
}
