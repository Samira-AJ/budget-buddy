
import {
  Component,
  OnDestroy,
  ChangeDetectorRef,
  NgZone
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonCard,
  IonCardContent,
  IonIcon,
  IonButton,
  IonSpinner
} from '@ionic/angular';

import { Chart, registerables } from 'chart.js';

import { addIcons } from 'ionicons';

import {
  sparklesOutline,
  trendingUpOutline,
  trendingDownOutline,
  pieChartOutline,
  walletOutline,
  informationCircleOutline,
  alertCircleOutline,
  calendarOutline,
  refreshOutline,
  analyticsOutline
} from 'ionicons/icons';

Chart.register(...registerables);


// ==========================================
// API INTERFACES
// ==========================================

interface MonthlyExpense {
  month: string;
  amount: number;
}

interface ForecastCategory {
  name: string;
  current: number;
  predicted: number;
  percentage: number;
  color: string;
}

interface ForecastInsight {
  type: string;
  title: string;
  message: string;
}

interface ForecastResponse {
  status: string;
  message?: string;

  method: string;
  method_label: string;
  history_count: number;

  forecast_month: string;
  predicted_expenses: number;
  previous_month_expenses: number;

  monthly_budget: number | null;
  budget_source: string;
  budget_month: string | null;

  projected_remaining: number | null;
  budget_usage: number | null;
  spending_change: number | null;

  historical_expenses: MonthlyExpense[];
  forecast_expenses: MonthlyExpense[];

  categories: ForecastCategory[];
  insights: ForecastInsight[];
}


@Component({
  selector: 'app-budget-forecast',
  templateUrl: './budget-forecast.page.html',
  styleUrls: ['./budget-forecast.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonCard,
    IonCardContent,
    IonIcon,
    IonButton,
    IonSpinner
  ]
})
export class BudgetForecastPage implements OnDestroy {

  private apiUrl =
    'http://localhost:5000/api/forecast';

  // ==========================================
  // PAGE STATE
  // ==========================================

  isLoading = false;
  errorMessage = '';
  insufficientData = false;
  insufficientMessage = '';

  forecast: ForecastResponse | null = null;

  private requestId = 0;
  private pageActive = false;

  // ==========================================
  // CHART INSTANCES
  // ==========================================

  private spendingChart?: Chart;
  private categoryChart?: Chart;
  private comparisonChart?: Chart;

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {
    addIcons({
      sparklesOutline,
      trendingUpOutline,
      trendingDownOutline,
      pieChartOutline,
      walletOutline,
      informationCircleOutline,
      alertCircleOutline,
      calendarOutline,
      refreshOutline,
      analyticsOutline
    });
  }

  // ==========================================
  // PAGE LIFECYCLE
  // ==========================================

  ionViewDidEnter() {
    this.pageActive = true;
    this.loadForecast();
  }

  ionViewWillLeave() {
    this.pageActive = false;
    this.requestId++;
    this.destroyCharts();
  }

  ngOnDestroy() {
    this.pageActive = false;
    this.requestId++;
    this.destroyCharts();
  }

  // ==========================================
  // FETCH FORECAST FROM FLASK
  // ==========================================

  async loadForecast() {

    const currentRequest = ++this.requestId;

    this.destroyCharts();

    this.isLoading = true;
    this.errorMessage = '';
    this.insufficientData = false;
    this.insufficientMessage = '';
    this.forecast = null;

    this.cdr.detectChanges();

    try {

      const response = await firstValueFrom(
        this.http.get<ForecastResponse>(
          this.apiUrl,
          {
            withCredentials: true
          }
        )
      );

      if (
        currentRequest !== this.requestId ||
        !this.pageActive
      ) {
        return;
      }

      this.ngZone.run(() => {

        this.isLoading = false;

        if (response.status === 'insufficient_data') {

          this.insufficientData = true;

          this.insufficientMessage =
            response.message ||
            'Not enough expense history to generate a forecast.';

          this.cdr.detectChanges();

          return;
        }

        if (response.status !== 'success') {

          this.errorMessage =
            response.message ||
            'Unable to generate your forecast.';

          this.cdr.detectChanges();

          return;
        }

        this.forecast = response;

        // Render the HTML before creating charts.
        this.cdr.detectChanges();

        requestAnimationFrame(() => {

          if (
            this.pageActive &&
            currentRequest === this.requestId
          ) {
            this.createCharts();
          }

        });

      });

    } catch (error: any) {

      if (
        currentRequest !== this.requestId ||
        !this.pageActive
      ) {
        return;
      }

      console.error(
        'Unable to load forecast:',
        error
      );

      this.ngZone.run(() => {

        this.isLoading = false;

        if (error.status === 401) {

          this.errorMessage =
            'Your session has expired. Please log in again.';

          this.router.navigate(['/login']);

        } else {

          this.errorMessage =
            'Unable to load your budget forecast. Please try again.';

        }

        this.cdr.detectChanges();

      });

    }

  }

  // ==========================================
  // FORMAT MONTH LABELS
  // ==========================================

  formatMonth(month: string | null): string {

    if (!month) return '';

    const [year, monthNumber] =
      month.split('-').map(Number);

    return new Date(
      year,
      monthNumber - 1,
      1
    ).toLocaleDateString('en-CA', {
      month: 'long',
      year: 'numeric'
    });

  }

  formatShortMonth(month: string): string {

    const [year, monthNumber] =
      month.split('-').map(Number);

    return new Date(
      year,
      monthNumber - 1,
      1
    ).toLocaleDateString('en-CA', {
      month: 'short',
      year: '2-digit'
    });

  }

  // ==========================================
  // FORECAST DISPLAY HELPERS
  // ==========================================

  get activeCategories(): ForecastCategory[] {

    return (this.forecast?.categories || [])
      .filter(category =>
        category.current > 0 ||
        category.predicted > 0
      );

  }

  get budgetLabel(): string {

    if (
      this.forecast?.budget_source ===
      'saved_forecast_budget'
    ) {
      return 'Monthly Budget';
    }

    return 'Reference Monthly Budget';

  }

  get budgetDescription(): string {

    if (!this.forecast) return '';

    if (
      this.forecast.budget_source ===
      'current_month_reference'
    ) {

      return (
        'Based on your ' +
        this.formatMonth(this.forecast.budget_month) +
        ' budget'
      );

    }

    if (
      this.forecast.budget_source ===
      'saved_forecast_budget'
    ) {

      return this.formatMonth(
        this.forecast.budget_month
      );

    }

    return 'No monthly budget set';

  }

  get historyDescription(): string {

    const count =
      this.forecast?.history_count || 0;

    return count === 1
      ? '1 completed month analyzed'
      : `${count} completed months analyzed`;

  }

  get spendingChangeText(): string {

    const change =
      this.forecast?.spending_change;

    if (change === null || change === undefined) {

      return 'No percentage comparison available';

    }

    if (change === 0) {

      return 'No change from last completed month';

    }

    const direction =
      change > 0 ? 'increase' : 'decrease';

    return (
      `${Math.abs(change).toFixed(1)}% ` +
      `${direction} from last completed month`
    );

  }

  get lastCompletedMonth(): string {

    const history =
      this.forecast?.historical_expenses || [];

    if (!history.length) return '';

    return this.formatMonth(
      history[history.length - 1].month
    );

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

  getInsightIcon(type: string): string {

    switch (type) {

      case 'highest_category':
        return 'pie-chart-outline';

      case 'increasing_spending':
        return 'trending-up-outline';

      case 'over_budget':
        return 'alert-circle-outline';

      case 'within_budget':
      case 'no_budget':
        return 'wallet-outline';

      default:
        return 'information-circle-outline';

    }

  }

  // ==========================================
  // CHART MANAGEMENT
  // ==========================================

  createCharts() {

    this.destroyCharts();

    this.createSpendingChart();
    this.createCategoryChart();
    this.createComparisonChart();

  }

  destroyCharts() {

    this.spendingChart?.destroy();
    this.categoryChart?.destroy();
    this.comparisonChart?.destroy();

    this.spendingChart = undefined;
    this.categoryChart = undefined;
    this.comparisonChart = undefined;

  }

  // ==========================================
  // SPENDING FORECAST LINE CHART
  // ==========================================

  createSpendingChart() {

    if (!this.forecast) return;

    const canvas = document.getElementById(
      'spendingForecastChart'
    ) as HTMLCanvasElement | null;

    if (!canvas) return;

    const historical =
      this.forecast.historical_expenses;

    const predicted =
      this.forecast.forecast_expenses;

    const labels = [
      ...historical.map(item =>
        this.formatShortMonth(item.month)
      ),
      ...predicted.map(item =>
        this.formatShortMonth(item.month)
      )
    ];

    const actualData: (number | null)[] = [
      ...historical.map(item => item.amount),
      ...predicted.map(() => null)
    ];

    const predictedData: (number | null)[] = [
      ...historical.map((item, index) =>
        index === historical.length - 1
          ? item.amount
          : null
      ),
      ...predicted.map(item => item.amount)
    ];

    const budgetData = labels.map(
      (_, index) =>
        index >= historical.length
          ? this.forecast!.monthly_budget
          : null
    );

    this.spendingChart = new Chart(canvas, {

      type: 'line',

      data: {

        labels,

        datasets: [
          {
            label: 'Actual Expenses',
            data: actualData,
            borderColor: '#10B981',
            backgroundColor:
              'rgba(16, 185, 129, 0.12)',
            borderWidth: 3,
            pointRadius: 4,
            tension: 0.3,
            fill: true
          },
          {
            label: 'Predicted Expenses',
            data: predictedData,
            borderColor: '#A78BFA',
            backgroundColor: '#A78BFA',
            borderWidth: 3,
            borderDash: [7, 5],
            pointRadius: 5,
            tension: 0.3
          },
          {
            label: 'Budget Reference',
            data: budgetData,
            borderColor: '#FBBF24',
            borderDash: [5, 5],
            borderWidth: 2,
            pointRadius: 0,
            hidden:
              this.forecast.monthly_budget === null
          }
        ]

      },

      options: {

        responsive: true,
        maintainAspectRatio: false,

        interaction: {
          mode: 'index',
          intersect: false
        },

        plugins: {
          tooltip: {
            backgroundColor: '#111827',
            titleColor: '#F1F5F9',
            bodyColor: '#F1F5F9',
            borderColor: '#334155',
            borderWidth: 1,
          },

          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 20,
              color: '#F1F5F9'
            }
          }

        },

        scales: {

          y: {
            beginAtZero: true,
            grid: { color: '#334155' },
            ticks: {
              color: '#94A3B8',
              callback: value => 'CA$' + value
            }
          },

          x: {
            grid: {
              display: false
            },
            ticks: { color: '#94A3B8' }
          }

        }

      }

    });

  }

  // ==========================================
  // CATEGORY DOUGHNUT CHART
  // ==========================================

  createCategoryChart() {

    if (!this.forecast) return;

    const canvas = document.getElementById(
      'categoryForecastChart'
    ) as HTMLCanvasElement | null;

    if (!canvas) return;

    const categories =
      this.activeCategories.filter(
        category => category.predicted > 0
      );

    if (!categories.length) return;

    this.categoryChart = new Chart(canvas, {

      type: 'doughnut',

      data: {

        labels: categories.map(
          category => category.name
        ),

        datasets: [
          {
            data: categories.map(
              category => category.predicted
            ),

            backgroundColor: categories.map(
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
        cutout: '68%',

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

                const amount = Number(context.raw);

                const total =
                  this.forecast?.predicted_expenses || 0;

                const percentage =
                  total > 0
                    ? amount / total * 100
                    : 0;

                return (
                  `${context.label}: ` +
                  `CA$${amount.toFixed(2)} ` +
                  `(${percentage.toFixed(1)}%)`
                );

              }

            }

          }

        }

      }

    });

  }

  // ==========================================
  // CATEGORY COMPARISON BAR CHART
  // ==========================================

  createComparisonChart() {

    if (!this.forecast) return;

    const canvas = document.getElementById(
      'categoryComparisonChart'
    ) as HTMLCanvasElement | null;

    if (!canvas) return;

    const categories = this.activeCategories;

    if (!categories.length) return;

    this.comparisonChart = new Chart(canvas, {

      type: 'bar',

      data: {

        labels: categories.map(
          category => category.name
        ),

        datasets: [
          {
            label: 'Last Completed Month',

            data: categories.map(
              category => category.current
            ),

            backgroundColor: '#10B981',
            borderRadius: 5,
            maxBarThickness: 28
          },
          {
            label: 'Predicted Expenses',

            data: categories.map(
              category => category.predicted
            ),

            backgroundColor: '#A78BFA',

            borderRadius: 5,
            maxBarThickness: 28
          }
        ]

      },

      options: {

        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',

        plugins: {
          tooltip: {
            backgroundColor: '#111827',
            titleColor: '#F1F5F9',
            bodyColor: '#F1F5F9',
            borderColor: '#334155',
            borderWidth: 1,
          },

          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              color: '#F1F5F9',
              padding: 15
            }
          }

        },

        scales: {

          x: {
            beginAtZero: true,
            grid: { color: '#334155' },
            ticks: {
              color: '#94A3B8',
              callback: value => 'CA$' + value
            }
          },

          y: {
            grid: {
              display: false
            },
            ticks: { color: '#94A3B8' }
          }

        }

      }

    });

  }

}
