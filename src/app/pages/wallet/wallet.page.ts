
import { Component, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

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
  trashOutline
} from 'ionicons/icons';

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
    IonLabel
  ]
})
export class WalletPage {

  private apiUrl = 'http://localhost:5000/api/expenses';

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
      trashOutline  
    });
  }

  // Runs whenever the Wallet page becomes active.
  ionViewWillEnter() {
    this.loadExpenses();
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

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Food & Dining': 'cart-outline',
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

 


}
