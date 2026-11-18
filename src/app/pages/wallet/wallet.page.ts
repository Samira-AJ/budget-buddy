import { Component, ChangeDetectorRef, NgZone, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonSpinner,
  IonPopover,
  IonList,
  IonItem,
  IonLabel,
  IonModal,
  IonInput,
  AlertController,
  ToastController
} from '@ionic/angular';

import { addIcons } from 'ionicons';
import {
  addOutline,
  searchOutline,
  walletOutline,
  receiptOutline,
  cartOutline,
  busOutline,
  filmOutline,
  schoolOutline,
  flashOutline,
  bagOutline,
  medkitOutline,
  ellipsisHorizontalOutline,
  refreshOutline,
  ellipsisVerticalOutline,
  createOutline,
  trashOutline,
  pieChartOutline,
  analyticsOutline,
  bulbOutline,
  calendarOutline,
  trendingDownOutline,
  alertCircleOutline,
  checkmarkCircleOutline,
  informationCircleOutline
} from 'ionicons/icons';

Chart.register(...registerables);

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


interface SpendingCategory {
  name: string;
  amount: number;
  percentage: number;
  color: string;
}

interface SpendingInsight {
  type: string;
  title: string;
  message: string;
}

interface SpendingOverview {
  status: string;
  month: string;
  month_label: string;

  total_expenses: number;
  transaction_count: number;

  monthly_budget: number | null;
  remaining_budget: number | null;
  budget_usage: number | null;

  average_daily_spending: number;
  days_elapsed: number;

  categories: SpendingCategory[];
  insights: SpendingInsight[];
}

@Component({
  selector: 'app-wallet',
  templateUrl: './wallet.page.html',
  styleUrls: ['./wallet.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonButton,
    IonIcon,
    IonSpinner,
    IonPopover,
    IonList,
    IonItem,
    IonLabel,
    IonModal,
    IonInput
  ]
})
export class WalletPage implements OnDestroy {

  private apiUrl = 'http://localhost:5000/api/expenses';


  // ========================================
  // MONTHLY SPENDING OVERVIEW
  // ========================================

  private overviewApiUrl =
    'http://localhost:5000/api/spending-overview';

  activeTab: 'transactions' | 'overview' = 'transactions';

  spendingOverview: SpendingOverview | null = null;

  isLoadingOverview = false;
  overviewError = '';

  private overviewRequestId = 0;

  selectedOverviewMonth = new Date().getMonth() + 1;
  selectedOverviewYear = new Date().getFullYear();

  overviewMonths = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
  ];

  // ========================================
  // SPENDING OVERVIEW CHARTS
  // ========================================

  private spendingDoughnutChart?: Chart;
  private spendingBarChart?: Chart;

  private overviewChartTimer?:
    ReturnType<typeof setTimeout>;

  // ========================================
  // MONTHLY BUDGET
  // ========================================

  private budgetApiUrl =
    'http://localhost:5000/api/budgets/monthly';

  currentMonth = this.getCurrentMonth();

  monthlyBudget: number | null = null;

  isLoadingBudget = false;
  budgetError = '';

  isBudgetModalOpen = false;
  budgetInput: number | null = null;
  isSavingBudget = false;

  expenses: Expense[] = [];

  searchTerm = '';
  selectedCategory = 'All Categories';
  selectedPeriod = 'This Month';

  isLoading = false;
  errorMessage = '';
  showAll = false;

  categories = [
    'All Categories',
    'Food & Dining',
    'Groceries',
    'Transportation',
    'Entertainment',
    'Education',
    'Utilities & Bills',
    'Shopping',
    'Health',
    'Other'
  ];

  periods = [
    'This Month',
    'Last Month',
    'All Time'
  ];

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private alertController: AlertController,
    private toastController: ToastController


  ) {

    addIcons({
      addOutline,
      receiptOutline,
      walletOutline,
      searchOutline,
      refreshOutline,
      ellipsisVerticalOutline,
      createOutline,
      trashOutline,
      pieChartOutline,
      analyticsOutline,
      bulbOutline,
      cartOutline,
      busOutline,
      filmOutline,
      schoolOutline,
      flashOutline,
      bagOutline,
      medkitOutline,
      ellipsisHorizontalOutline,
      calendarOutline,
      trendingDownOutline,
      alertCircleOutline,
      checkmarkCircleOutline,
      informationCircleOutline
    });
  }


  // Runs whenever the Wallet page becomes active.

  ionViewWillEnter(): void {

    this.currentMonth = this.getCurrentMonth();

    this.loadExpenses();
    this.loadMonthlyBudget();

    if (this.activeTab === 'overview') {

      this.loadSpendingOverview();

    }
  }


  async loadExpenses() {
    this.isLoading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    try {
      const response = await firstValueFrom(
        this.http.get<{ expenses: Expense[] }>(
          this.apiUrl,
          { withCredentials: true }
        )
      );

      this.ngZone.run(() => {
        this.expenses = response.expenses || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      });

    } catch (error: any) {
      console.error('Error loading expenses:', error);

      this.ngZone.run(() => {
        this.errorMessage = error.status === 401
          ? 'Your session has expired. Please log in again.'
          : 'Unable to load expenses. Please try again.';

        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }

  // Current-month expenses for the summary cards.
  get monthlyExpenses(): Expense[] {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();

    return this.expenses.filter(expense => {
      const [y, m] = expense.expense_date.split('-').map(Number);

      return y === year && m === month + 1;
    });
  }

  get totalExpenses(): number {
    return this.monthlyExpenses.reduce(
      (total, expense) => total + Number(expense.amount),
      0
    );
  }

  get transactionCount(): number {
    return this.monthlyExpenses.length;
  }

  // Filters for expense history.
  get filteredExpenses(): Expense[] {
    const search = this.searchTerm.toLowerCase().trim();
    const now = new Date();

    return this.expenses.filter(expense => {

      const matchesSearch =
        expense.expense_name.toLowerCase().includes(search) ||
        expense.category.toLowerCase().includes(search);

      const matchesCategory =
        this.selectedCategory === 'All Categories' ||
        expense.category === this.selectedCategory;

      const [year, month] = expense.expense_date
        .split('-')
        .map(Number);

      let matchesPeriod = true;

      if (this.selectedPeriod === 'This Month') {
        matchesPeriod =
          year === now.getFullYear() &&
          month === now.getMonth() + 1;
      }

      if (this.selectedPeriod === 'Last Month') {
        const lastMonth = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1
        );

        matchesPeriod =
          year === lastMonth.getFullYear() &&
          month === lastMonth.getMonth() + 1;
      }

      return matchesSearch && matchesCategory && matchesPeriod;
    });
  }

  get visibleExpenses(): Expense[] {
    return this.showAll
      ? this.filteredExpenses
      : this.filteredExpenses.slice(0, 5);
  }

  resetList() {
    this.showAll = false;
  }

  getCategoryColor(category: string): string {
    const colors: Record<string, string> = {
      'Food & Dining': '#FB923C',
      'Groceries': '#34D399',
      'Transportation': '#60A5FA',
      'Entertainment': '#A78BFA',
      'Education': '#22D3EE',
      'Utilities & Bills': '#FBBF24',
      'Shopping': '#F472B6',
      'Health': '#FB7185',
      'Other': '#94A3B8',
    };
    return colors[category] || colors['Other'];
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Food & Dining': 'cart-outline',
      'Groceries': 'cart-outline',
      'Transportation': 'bus-outline',
      'Entertainment': 'film-outline',
      'Education': 'school-outline',
      'Utilities & Bills': 'flash-outline',
      'Shopping': 'bag-outline',
      'Health': 'medkit-outline',
      'Other': 'ellipsis-horizontal-outline'
    };

    return icons[category] || 'receipt-outline';
  }

  formatDate(dateString: string): string {
    const [year, month, day] = dateString.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
      'en-CA',
      {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }
    );
  }

  goToAddExpense() {
    this.router.navigate(['/add-expense']);
  }



  editExpense(expense: Expense) {
    this.router.navigate(['/add-expense'], {
      state: {
        expenseToEdit: expense
      }
    });
  }



  async deleteExpense(expense: Expense) {

    const alert = await this.alertController.create({
      header: 'Delete Expense',
      message: `Are you sure you want to delete "${expense.expense_name}"? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            void this.confirmDeleteExpense(expense.id);
          }
        }
      ]
    });

    await alert.present();
  }

  async confirmDeleteExpense(expenseId: number) {

    try {
      await firstValueFrom(
        this.http.delete(
          `${this.apiUrl}/${expenseId}`,
          { withCredentials: true }
        )
      );

      await this.loadExpenses();

      const toast = await this.toastController.create({
        message: 'Expense deleted successfully!',
        duration: 2500,
        color: 'success',
        position: 'bottom'
      });

      await toast.present();

    } catch (error) {
      console.error('Error deleting expense:', error);

      const toast = await this.toastController.create({
        message: 'Unable to delete expense. Please try again.',
        duration: 3000,
        color: 'danger',
        position: 'bottom'
      });

      await toast.present();
    }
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


  // ========================================
  // LOAD MONTHLY BUDGET
  // ========================================

  async loadMonthlyBudget(): Promise<void> {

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

      this.monthlyBudget = response.budget
        ? Number(response.budget.budget_amount)
        : null;

    } catch (error) {

      console.error(
        'Unable to load monthly budget:',
        error
      );

      this.budgetError =
        'Unable to load your monthly budget.';

    } finally {

      this.isLoadingBudget = false;
      this.cdr.detectChanges();

    }
  }


  // ========================================
  // OPEN BUDGET MODAL
  // ========================================

  openBudgetModal(): void {

    if (this.isLoadingBudget || this.budgetError) {
      return;
    }

    this.budgetInput = this.monthlyBudget;

    this.isBudgetModalOpen = true;

  }


  // ========================================
  // CLOSE BUDGET MODAL
  // ========================================

  closeBudgetModal(): void {

    if (this.isSavingBudget) {
      return;
    }

    this.isBudgetModalOpen = false;

  }


  // ========================================
  // SAVE OR UPDATE MONTHLY BUDGET
  // ========================================

  async saveMonthlyBudget(): Promise<void> {

    if (this.isSavingBudget) {
      return;
    }

    const amount = Number(this.budgetInput);

    // Validate the amount.
    if (
      this.budgetInput === null ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 99999999.99 ||
      Math.abs(
        amount * 100 - Math.round(amount * 100)
      ) > 0.000001
    ) {

      const toast = await this.toastController.create({
        message:
          'Please enter a valid positive budget amount with up to two decimal places.',
        duration: 3000,
        color: 'danger',
        position: 'bottom'
      });

      await toast.present();

      return;
    }

    this.isSavingBudget = true;
    this.cdr.detectChanges();

    try {

      const response = await firstValueFrom(
        this.http.put<{
          message: string;
          budget: MonthlyBudget;
        }>(
          this.budgetApiUrl,
          {
            month: this.currentMonth,
            budget_amount: amount
          },
          { withCredentials: true }
        )
      );

      // Update the Wallet budget card.
      this.monthlyBudget =
        Number(response.budget.budget_amount);

      // Close the modal.
      this.isBudgetModalOpen = false;

      const toast = await this.toastController.create({
        message: 'Monthly budget saved successfully!',
        duration: 2500,
        color: 'success',
        position: 'bottom'
      });

      await toast.present();

    } catch (error) {

      console.error(
        'Unable to save monthly budget:',
        error
      );

      const toast = await this.toastController.create({
        message:
          'Unable to save your monthly budget. Please try again.',
        duration: 3000,
        color: 'danger',
        position: 'bottom'
      });

      await toast.present();

    } finally {

      this.isSavingBudget = false;
      this.cdr.detectChanges();

    }
  }


  // ========================================
  // SWITCH WALLET TABS
  // ========================================


  switchTab(tab: 'transactions' | 'overview'): void {

    if (this.activeTab === tab) {
      return;
    }

    this.destroyOverviewCharts();

    this.activeTab = tab;

    if (tab === 'overview') {

      this.loadSpendingOverview();

    } else {

      this.overviewRequestId++;

      this.isLoadingOverview = false;

    }

  }


  // ========================================
  // AVAILABLE YEARS
  // ========================================

  get overviewYears(): number[] {

    const currentYear = new Date().getFullYear();

    const expenseYears = this.expenses
      .map(expense =>
        Number(expense.expense_date.split('-')[0])
      )
      .filter(year =>
        Number.isInteger(year) &&
        year >= 1 &&
        year <= currentYear
      );

    const earliestYear = Math.min(
      currentYear - 4,
      ...expenseYears
    );

    return Array.from(
      { length: currentYear - earliestYear + 1 },
      (_, index) => currentYear - index
    );

  }


  // ========================================
  // AVAILABLE MONTHS
  // ========================================

  get availableOverviewMonths() {

    const today = new Date();

    if (
      this.selectedOverviewYear === today.getFullYear()
    ) {

      return this.overviewMonths.filter(
        month => month.value <= today.getMonth() + 1
      );

    }

    return this.overviewMonths;

  }


  // ========================================
  // FORMAT SELECTED MONTH
  // ========================================

  get selectedOverviewPeriod(): string {

    const month = String(
      this.selectedOverviewMonth
    ).padStart(2, '0');

    return `${this.selectedOverviewYear}-${month}`;

  }


  // ========================================
  // HANDLE FILTER CHANGES
  // ========================================

  onOverviewPeriodChange(): void {

    const today = new Date();

    if (
      this.selectedOverviewYear === today.getFullYear()
      &&
      this.selectedOverviewMonth > today.getMonth() + 1
    ) {

      this.selectedOverviewMonth = today.getMonth() + 1;

    }

    this.loadSpendingOverview();

  }


  // ========================================
  // RETRIEVE MONTHLY SPENDING OVERVIEW
  // ========================================

  async loadSpendingOverview(): Promise<void> {

    const requestId = ++this.overviewRequestId;
    this.destroyOverviewCharts();

    this.isLoadingOverview = true;
    this.overviewError = '';
    this.spendingOverview = null;

    this.cdr.detectChanges();

    try {

      const response = await firstValueFrom(

        this.http.get<SpendingOverview>(

          this.overviewApiUrl,

          {
            params: {
              month: this.selectedOverviewPeriod
            },

            withCredentials: true
          }

        )

      );

      if (requestId !== this.overviewRequestId) {
        return;
      }

      this.spendingOverview = response;

    } catch (error: any) {

      if (requestId !== this.overviewRequestId) {
        return;
      }

      console.error(
        'Unable to retrieve spending overview:',
        error
      );

      this.overviewError = error.status === 401

        ? 'Your session has expired. Please log in again.'

        : 'Unable to load your spending overview. Please try again.';

    } finally {

      if (requestId === this.overviewRequestId) {

        this.isLoadingOverview = false;

        this.cdr.detectChanges();

        if (
          this.spendingOverview &&
          this.spendingOverview.total_expenses > 0 &&
          this.activeTab === 'overview'
        ) {

          this.scheduleOverviewCharts();

        }

      }

    }

  }


  // ========================================
  // BUDGET PROGRESS BAR
  // ========================================

  get overviewBudgetProgress(): number {

    const usage = this.spendingOverview?.budget_usage ?? 0;

    return Math.min(
      Math.max(usage, 0),
      100
    );

  }


  // ========================================
  // FORMAT CURRENCY FOR CHARTS
  // ========================================

  formatOverviewCurrency(amount: number): string {

    return new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency: 'CAD',
      currencyDisplay: 'code'
    }).format(amount);

  }


  // ========================================
  // RENDER SPENDING OVERVIEW CHARTS
  // ========================================

  private renderOverviewCharts(): void {

    this.destroyOverviewCharts();

    const overview = this.spendingOverview;

    if (
      !overview ||
      overview.total_expenses <= 0 ||
      this.activeTab !== 'overview'
    ) {
      return;
    }

    const doughnutCanvas = document.getElementById(
      'walletSpendingDoughnut'
    ) as HTMLCanvasElement | null;

    const barCanvas = document.getElementById(
      'walletSpendingBar'
    ) as HTMLCanvasElement | null;

    const categories = overview.categories;

    const activeCategories = categories.filter(
      category => category.amount > 0
    );


    // ======================================
    // DOUGHNUT CHART
    // ======================================

    if (doughnutCanvas) {

      this.spendingDoughnutChart = new Chart(
        doughnutCanvas,
        {
          type: 'doughnut',

          data: {

            labels: activeCategories.map(
              category => category.name
            ),

            datasets: [
              {
                data: activeCategories.map(
                  category => category.amount
                ),

                backgroundColor: activeCategories.map(
                  category => this.getCategoryColor(category.name)
                ),

                borderColor: '#1E293B',
                borderWidth: 3,
                hoverOffset: 8
              }
            ]

          },

          options: {

            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',

            plugins: {

              legend: {
                display: false
              },

              tooltip: {
                backgroundColor: '#111827',
                titleColor: '#F1F5F9',
                bodyColor: '#F1F5F9',
                borderColor: '#334155',
                borderWidth: 1,

                callbacks: {

                  label: context => {

                    const category =
                      activeCategories[context.dataIndex];

                    return (
                      category.name + ': ' +
                      this.formatOverviewCurrency(
                        category.amount
                      ) +
                      ' (' + category.percentage + '%)'
                    );

                  }

                }

              }

            },

            animation: {
              duration: 600
            }

          }

        }
      );

    }


    // ======================================
    // HORIZONTAL BAR CHART
    // ======================================

    if (barCanvas) {

      this.spendingBarChart = new Chart(
        barCanvas,
        {

          type: 'bar',

          data: {

            labels: categories.map(
              category => category.name
            ),

            datasets: [
              {
                label: 'Actual Spending',

                data: categories.map(
                  category => category.amount
                ),

                backgroundColor: categories.map(
                  category => this.getCategoryColor(category.name)
                ),

                borderRadius: 7,
                borderSkipped: false,
                maxBarThickness: 24
              }
            ]

          },

          options: {

            indexAxis: 'y',

            responsive: true,
            maintainAspectRatio: false,

            plugins: {

              legend: {
                display: false
              },

              tooltip: {
                backgroundColor: '#111827',
                titleColor: '#F1F5F9',
                bodyColor: '#F1F5F9',
                borderColor: '#334155',
                borderWidth: 1,

                callbacks: {

                  label: context =>

                    this.formatOverviewCurrency(
                      Number(context.raw)
                    )

                }

              }

            },

            scales: {

              x: {

                beginAtZero: true,

                grid: {
                  color: '#334155'
                },

                ticks: {

                  color: '#94A3B8',

                  callback: value =>
                    '$' + Number(value).toLocaleString('en-CA')

                }

              },

              y: {

                grid: {
                  display: false
                },

                ticks: {

                  color: '#F1F5F9',

                  font: {
                    size: 12
                  }

                }

              }

            },

            animation: {
              duration: 600
            }

          }

        }
      );

    }

  }


  // ========================================
  // SCHEDULE CHART RENDERING
  // ========================================

  private scheduleOverviewCharts(): void {

    if (this.overviewChartTimer !== undefined) {

      clearTimeout(this.overviewChartTimer);

    }

    this.overviewChartTimer = setTimeout(() => {

      this.overviewChartTimer = undefined;

      this.renderOverviewCharts();

    }, 100);

  }


  // ========================================
  // DESTROY EXISTING CHARTS
  // ========================================

  private destroyOverviewCharts(): void {

    if (this.overviewChartTimer !== undefined) {

      clearTimeout(this.overviewChartTimer);

      this.overviewChartTimer = undefined;

    }

    this.spendingDoughnutChart?.destroy();
    this.spendingBarChart?.destroy();

    this.spendingDoughnutChart = undefined;
    this.spendingBarChart = undefined;

  }


  // ========================================
  // MONTHLY INSIGHT ICONS
  // ========================================

  getOverviewInsightIcon(type: string): string {

    switch (type) {

      case 'highest_category':
        return 'pie-chart-outline';

      case 'average_daily':
        return 'calendar-outline';

      case 'lowest_category':
        return 'trending-down-outline';

      case 'over_budget':
        return 'alert-circle-outline';

      case 'within_budget':
        return 'checkmark-circle-outline';

      case 'no_budget':
        return 'information-circle-outline';

      default:
        return 'bulb-outline';

    }

  }


  // ========================================
  // PAGE CLEANUP
  // ========================================

  ionViewWillLeave(): void {

    this.overviewRequestId++;

    this.isLoadingOverview = false;

    this.destroyOverviewCharts();

  }


  ngOnDestroy(): void {

    this.overviewRequestId++;

    this.destroyOverviewCharts();

  }


}
