
import {
  Component,
  ChangeDetectorRef,
  NgZone,
  OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  firstValueFrom,
  Subject,
  Subscription,
  of,
  debounceTime,
  distinctUntilChanged,
  switchMap,
  catchError
} from 'rxjs';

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
export class AddExpensePage implements OnDestroy {

  private apiUrl = 'http://localhost:5000/api/expenses';


  private aiApiUrl = 'http://localhost:5000/api/predict-category';

  private expenseNameChanges = new Subject<string>();
  private predictionSubscription?: Subscription;

  aiSuggestedCategory = '';
  aiConfidence = 0;
  isPredicting = false;
  aiError = '';

  expenseName = '';
  amount: number | null = null;
  category = '';
  expenseDate = this.getTodayDate();
  notes = '';

  submitted = false;
  isSaving = false;
  isEditMode = false;
  editingExpenseId: number | null = null;

  categories = [
    'Groceries',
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

  ) {
    this.loadEditExpense();
    this.initializeAiPrediction();
  }


  loadEditExpense() {
    const expense = history.state?.expenseToEdit;

    if (expense && expense.id) {
      this.isEditMode = true;
      this.editingExpenseId = expense.id;

      this.expenseName = expense.expense_name;
      this.amount = Number(expense.amount);
      this.category = expense.category;
      this.expenseDate = expense.expense_date;
      this.notes = expense.notes || '';
    }
  }


  initializeAiPrediction() {
    this.predictionSubscription = this.expenseNameChanges.pipe(
      debounceTime(500),
      distinctUntilChanged(),

      switchMap((expenseName) => {
        const cleanedName = expenseName.trim();

        if (!cleanedName) {
          this.isPredicting = false;
          this.changeDetectorRef.detectChanges();
          return of(null);
        }

        return this.http.post<{
          success: boolean;
          category: string;
          confidence: number;
        }>(
          this.aiApiUrl,
          { expense_name: cleanedName },
          { withCredentials: true }
        ).pipe(
          catchError((error) => {
            console.error('AI prediction error:', error);

            this.ngZone.run(() => {
              this.aiError =
                'AI suggestion is unavailable. Please select a category manually.';
              this.isPredicting = false;
              this.changeDetectorRef.detectChanges();
            });

            return of(null);
          })
        );
      })
    ).subscribe((response) => {
      this.ngZone.run(() => {
        if (
          response?.success &&
          this.categories.includes(response.category)
        ) {
          this.aiSuggestedCategory = response.category;
          this.aiConfidence = response.confidence;
          this.aiError = '';
        }

        this.isPredicting = false;
        this.changeDetectorRef.detectChanges();
      });
    });
  }

  onExpenseNameChange(value: string | null | undefined) {
    this.aiSuggestedCategory = '';
    this.aiConfidence = 0;
    this.aiError = '';

    const expenseName = value ?? '';

    this.isPredicting = expenseName.trim().length > 0;

    // Emit immediately so the stream can debounce
    // and cancel an outdated prediction request.
    this.expenseNameChanges.next(expenseName);

    this.changeDetectorRef.detectChanges();
  }

  useAiSuggestion() {
    if (
      this.aiSuggestedCategory &&
      this.categories.includes(this.aiSuggestedCategory)
    ) {
      this.category = this.aiSuggestedCategory;
      this.changeDetectorRef.detectChanges();
    }
  }

  ngOnDestroy() {
    this.predictionSubscription?.unsubscribe();
    this.expenseNameChanges.complete();
  }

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
        'Please complete all required fields correctly.',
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
    this.changeDetectorRef.detectChanges();

    try {
      if (this.isEditMode && this.editingExpenseId !== null) {

        // UPDATE existing expense
        await firstValueFrom(
          this.http.put(
            `${this.apiUrl}/${this.editingExpenseId}`,
            expenseData,
            { withCredentials: true }
          )
        );

        await this.showToast(
          'Expense updated successfully!',
          'success'
        );

        this.ngZone.run(() => {
          this.router.navigate(['/wallet']);
        });

      } else {

        // CREATE new expense
        await firstValueFrom(
          this.http.post(
            this.apiUrl,
            expenseData,
            { withCredentials: true }
          )
        );

        await this.showToast(
          'Expense saved successfully!',
          'success'
        );

        this.ngZone.run(() => {
          this.resetForm();
          this.changeDetectorRef.detectChanges();
        });
      }

    } catch (error: any) {
      console.error('Error saving expense:', error);

      await this.showToast(
        error.error?.message ||
        'Unable to save expense. Please try again.',
        'danger'
      );

    } finally {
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

    // Clear AI suggestion state
    this.expenseNameChanges.next('');
    this.aiSuggestedCategory = '';
    this.aiConfidence = 0;
    this.aiError = '';
    this.isPredicting = false;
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
    this.router.navigate([
      this.isEditMode ? '/wallet' : '/dashboard'
    ]);
  }
}
