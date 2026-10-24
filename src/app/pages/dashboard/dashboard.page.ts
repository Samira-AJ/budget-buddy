import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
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
export class DashboardPage implements OnInit {

  firstName = '';

  ngOnInit() {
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
  constructor(
    private authService: AuthService,
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) { }



  // Mock data for demonstration purposes
  totalBalance = 4250;
  monthlyIncome = 5500;
  monthlyExpenses = 1250;

  transactions = [
    { name: 'Groceries', category: 'Food', amount: 85 },
    { name: 'Bus Pass', category: 'Transport', amount: 120 },
    { name: 'Internet', category: 'Bills', amount: 65 }
  ];

}