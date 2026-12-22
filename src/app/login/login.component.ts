import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.scss']
})
export class LoginComponent {

    email = '';
    password = '';
    error = '';
    submitting = false;
    sessionExpired: boolean;

    constructor(
        private authService: AuthService,
        private router: Router,
        route: ActivatedRoute
    ) {
        this.sessionExpired = route.snapshot.queryParamMap.has('expired');
    }

    login() {
        this.error = '';
        this.submitting = true;
        this.authService.login(this.email, this.password)
            .subscribe({
                next: () => this.router.navigate(['/']),
                error: (err: HttpErrorResponse) => {
                    this.submitting = false;
                    this.error = err.status === 401
                        ? 'Invalid email or password'
                        : 'Could not reach the server. Please try again.';
                }
            });
    }

    viewAsGuest() {
        this.authService.loginAsGuest();
        this.router.navigate(['/dashboard']);
    }
}
