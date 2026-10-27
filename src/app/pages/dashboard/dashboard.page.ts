
import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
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
  IonButton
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

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonCard,
    IonCardContent,
    IonButton,
    RouterLink
  ]
})
export class DashboardPage implements OnInit {

  private apiUrl = 'http://localhost:5000/api/expenses';

  firstName = '';

  // Existing mock data - unchanged for now
  totalBalance = 4250;
  monthlyIncome = 5500;
  monthlyExpenses = 1250;

  // Real expenses from MySQL
  recentExpenses: Expense[] = [];

  isLoadingExpenses = false;
  expenseError = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private http: HttpClient
  ) {}

  ngOnInit() {
    // Keep Samira's existing profile functionality.
    this.authService.getProfile().subscribe({
      next: (response) => {
        this.ngZone.run(() => {
          this.firstName = response.user.first_name;
          this.cdr.detectChanges();
        });
      },

      error: (error) => {
        console.error('Unable to load user profile:', error);

        if (error.status === 401) {
          this.router.navigate(['/login']);
        }
      }
    });
  }

  // Refresh expenses every time the Dashboard is opened.
  ionViewWillEnter() {
    this.loadRecentExpenses();
  }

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

        // Sort by expense date, newest first.
        // Use ID as a tie-breaker for expenses on the same date.
        this.recentExpenses = expenses
          .sort((a, b) => {
            const dateComparison =
              b.expense_date.localeCompare(a.expense_date);

            return dateComparison !== 0
              ? dateComparison
              : b.id - a.id;
          })
          .slice(0, 3);

        this.isLoadingExpenses = false;
        this.cdr.detectChanges();
      });

    } catch (error: any) {
      console.error('Unable to load recent expenses:', error);

      this.ngZone.run(() => {
        this.expenseError = error.status === 401
          ? 'Your session has expired. Please log in again.'
          : 'Unable to load recent expenses. Please try again.';

        this.isLoadingExpenses = false;
        this.cdr.detectChanges();
      });
    }
  }
}
