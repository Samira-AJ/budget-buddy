import {
  Component,
  ChangeDetectorRef
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { finalize, timeout } from 'rxjs';

import {
  IonContent,
  IonButton,
  IonIcon,
  IonInput
} from '@ionic/angular';

@Component({
  selector: 'app-signup',
  templateUrl: './signup.page.html',
  styleUrls: ['./signup.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonButton,
    IonIcon,
    IonInput,
    RouterLink,
    FormsModule
  ]
})


export class SignupPage {
  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';

  errorMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }


  register() {
    this.errorMessage = '';

    if (
      !this.firstName.trim() ||
      !this.lastName.trim() ||
      !this.email.trim() ||
      !this.password ||
      !this.confirmPassword
    ) {
      this.errorMessage = 'Please complete all fields.';
      return;
    }
    if (this.password.length < 8) {
      this.errorMessage =
        'Password is too short. Please use at least 8 characters.';
      return;
    }

    if (this.password.length > 128) {
      this.errorMessage =
        'Password cannot exceed 128 characters.';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }


    this.isLoading = true;
    this.errorMessage = '';

    this.authService.register({
      first_name: this.firstName.trim(),
      last_name: this.lastName.trim(),
      email: this.email.trim(),
      password: this.password,
      confirm_password: this.confirmPassword
    })
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/login']);
        },

        error: (error) => {
          if (error.status === 409) {
            this.errorMessage =
              'Email is already registered. Please sign in.';
          }
          else if (error.name === 'TimeoutError') {
            this.errorMessage =
              'Registration is taking too long. Please try again.';
          }
          else if (error.status === 400) {
            this.errorMessage =
              error.error?.message ||
              'Please check your registration information.';
          }
          else {
            this.errorMessage =
              error.error?.message ||
              'Unable to create account. Please try again.';
          }

          this.isLoading = false;
          this.cdr.detectChanges();
        }
      });

  }
}