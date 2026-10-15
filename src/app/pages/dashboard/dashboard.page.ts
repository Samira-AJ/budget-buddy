import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonContent, IonHeader, IonToolbar,
  IonTitle, IonButtons, IonMenuButton,
  IonCard, IonCardContent, IonButton
} from '@ionic/angular';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonHeader, IonToolbar,
    IonTitle, IonButtons, IonMenuButton,
    IonCard, IonCardContent, IonButton,
    RouterLink
  ]
})
export class DashboardPage {

  totalBalance = 4250;
  monthlyIncome = 5500;
  monthlyExpenses = 1250;

  transactions = [
    { name: 'Groceries', category: 'Food', amount: 85 },
    { name: 'Bus Pass', category: 'Transport', amount: 120 },
    { name: 'Internet', category: 'Bills', amount: 65 }
  ];

}