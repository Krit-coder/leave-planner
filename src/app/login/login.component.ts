import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly email = signal('');
  readonly password = signal('');
  readonly error = signal('');
  readonly submitting = signal(false);
  readonly sessionExpired = inject(ActivatedRoute).snapshot.queryParamMap.has('expired');

  /** Decoration: strips of tape on an empty planner. */
  readonly strips = [
    { row: 1, from: 2, to: 5, type: 'P' },
    { row: 2, from: 7, to: 8, type: 'U' },
    { row: 3, from: 4, to: 9, type: 'P' },
    { row: 4, from: 1, to: 2, type: 'half' },
    { row: 5, from: 6, to: 8, type: 'P' },
    { row: 6, from: 3, to: 4, type: 'U' },
    { row: 7, from: 7, to: 9, type: 'half' }
  ];

  login() {
    this.error.set('');
    this.submitting.set(true);
    this.auth.login(this.email(), this.password()).subscribe({
      next: () => this.router.navigate(['/']),
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.status === 401
          ? 'Email or password is wrong.'
          : 'Could not reach the server. Check your connection and try again.');
      }
    });
  }

  viewAsGuest() {
    this.auth.loginAsGuest();
    this.router.navigate(['/dashboard']);
  }
}
