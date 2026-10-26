
import { Component, ChangeDetectorRef, NgZone} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonMenuButton,
  IonCard,
  IonCardContent,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonButton,
  IonNote,
  ToastController
} from '@ionic/angular';

@Component({
  selector: 'app-add-expense',
  templateUrl: './add-expense.page.html',
  styleUrls: ['./add-expense.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonCard,
    IonCardContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonButton,
    IonNote
  ]
})
export class AddExpensePage {

  private apiUrl = 'http://localhost:5000/api/expenses';

  expenseName = '';
  amount: number | null = null;
  category = '';
  expenseDate = this.getTodayDate();
  notes = '';

  submitted = false;
  isSaving = false;

  categories = [
    'Food & Dining',
    'Transportation',
    'Entertainment',
    'Education',
    'Utilities & Bills',
    'Shopping',
    'Health',
    'Other'
  ];

  constructor(
    private router: Router,
    private toastController: ToastController,
    private http: HttpClient,
    private changeDetectorRef: ChangeDetectorRef,
    private ngZone: NgZone
    
  ) {}

  getTodayDate(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  get isFormValid(): boolean {
    const amount = Number(this.amount);

    return (
      this.expenseName.trim().length > 0 &&
      this.expenseName.trim().length <= 100 &&
      this.amount !== null &&
      Number.isFinite(amount) &&
      amount > 0 &&
      amount <= 99999999.99 &&
      Number.isInteger(amount * 100) &&
      this.categories.includes(this.category) &&
      this.expenseDate !== '' &&
      this.notes.length <= 500
    );
  }

  async saveExpense() {
    if (this.isSaving) {
      return;
    }

    this.submitted = true;

    if (!this.isFormValid) {
      await this.showToast(
        'Please complete all required fields correctly. Use at most two decimal places.',
        'danger'
      );
      return;
    }

    const expenseData = {
      expense_name: this.expenseName.trim(),
      amount: Number(this.amount),
      category: this.category,
      expense_date: this.expenseDate,
      notes: this.notes.trim()
    };

    this.isSaving = true;

    try {
      const response = await firstValueFrom(
        this.http.post<{ message: string }>(
          this.apiUrl,
          expenseData,
          { withCredentials: true }
        )
      );

      console.log('Expense saved:', response);

      await this.showToast(
        'Expense saved successfully!',
        'success'
      );

      this.resetForm();

    } catch (error) {
      console.error('Error saving expense:', error);

      const httpError = error as HttpErrorResponse;

      if (httpError.status === 401) {
        await this.showToast(
          'Your session has expired. Please log in again.',
          'danger'
        );
      } else {
        await this.showToast(
          httpError.error?.message ||
          'Unable to save expense. Please try again.',
          'danger'
        );
      }

    } 
    
  
  finally {
    this.ngZone.run(() => {
      this.isSaving = false;
      this.changeDetectorRef.detectChanges();
    });
}

  }

  resetForm() {
    this.expenseName = '';
    this.amount = null;
    this.category = '';
    this.expenseDate = this.getTodayDate();
    this.notes = '';
    this.submitted = false;
  }

  async showToast(
    message: string,
    color: string
  ) {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });

    await toast.present();
  }

  cancel() {
    this.router.navigate(['/dashboard']);
  }
}
