import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page')
        .then(m => m.LoginPage)
  },
  {
    path: 'signup',
    loadComponent: () =>
      import('./pages/signup/signup.page')
        .then(m => m.SignupPage)
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.page')
        .then(m => m.DashboardPage)
  },
  {
    path: 'wallet',
    loadComponent: () =>
      import('./pages/wallet/wallet.page')
        .then(m => m.WalletPage)
  },
  {
    path: 'add-expense',
    loadComponent: () =>
      import('./pages/add-expense/add-expense.page')
        .then(m => m.AddExpensePage)
  },
  {
  path: 'budget-forecast',
    loadComponent: () =>
      import('./pages/budget-forecast/budget-forecast.page')
        .then(m => m.BudgetForecastPage)
  },
  {
    path: 'notifications',
    loadComponent: () =>
      import('./pages/notifications/notifications.page')
        .then(m => m.NotificationsPage)
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];