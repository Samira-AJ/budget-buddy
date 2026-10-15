import { Component } from '@angular/core';
import {
  IonContent, IonHeader, IonToolbar,
  IonTitle, IonButtons, IonMenuButton,
  IonCard, IonCardContent
} from '@ionic/angular';

@Component({
  selector: 'app-wallet',
  templateUrl: './wallet.page.html',
  styleUrls: ['./wallet.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonHeader, IonToolbar,
    IonTitle, IonButtons, IonMenuButton,
    IonCard, IonCardContent
  ]
})
export class WalletPage {

  balance = 4250;

  transactions = [
    {
      name: 'Groceries',
      category: 'Food',
      date: 'Oct 12, 2026',
      amount: -85
    },
    {
      name: 'Salary',
      category: 'Income',
      date: 'Oct 10, 2026',
      amount: 2500
    },
    {
      name: 'Transportation',
      category: 'Transport',
      date: 'Oct 8, 2026',
      amount: -120
    }
  ];

}