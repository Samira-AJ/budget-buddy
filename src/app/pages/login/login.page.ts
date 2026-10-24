import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ChangeDetectorRef, NgZone } from '@angular/core';
import { finalize, timeout } from 'rxjs';

import {
  IonContent,
  IonButton,
  IonInput,
  IonIcon
} from '@ionic/angular';

import { addIcons } from 'ionicons';
import { walletOutline } from 'ionicons/icons';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonButton,
    IonInput,
    IonIcon,
    RouterLink,
    FormsModule
  ]
})
export class LoginPage {

  email = '';
  password = '';
  errorMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {
    addIcons({ walletOutline });
  }


  login() {
    this.errorMessage = '';

    // Check empty fields
    if (!this.email.trim() || !this.password) {
      this.errorMessage = 'Please enter your email and password.';
      this.cdr.detectChanges();
      return;
    }

    this.isLoading = true;
    this.cdr.detectChanges();

    this.authService.login(
      this.email.trim(),
      this.password
    )
      .pipe(
        timeout(15000),
        finalize(() => {
          this.ngZone.run(() => {
            this.isLoading = false;
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: () => {
          this.ngZone.run(() => {
            this.router.navigate(['/dashboard']);
          });
        },

        error: (error) => {
          this.ngZone.run(() => {
            if (error.name === 'TimeoutError') {
              this.errorMessage =
                'Login is taking too long. Please try again.';
            } else if (error.status === 401) {
              this.errorMessage =
                'Invalid email or password. Please try again.';
            } else {
              this.errorMessage =
                error.error?.message ||
                'Unable to sign in. Please try again.';
            }

            this.isLoading = false;
            this.cdr.detectChanges();
          });
        }
      });
  }


}
