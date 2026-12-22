import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Sends the token with every request, and goes back to login when the server rejects it. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // For the login call itself, 401 just means a wrong password
  if (req.url.endsWith('/auth/login')) {
    return next(req);
  }

  if (auth.isLoggedIn()) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${auth.getToken()}` } });
  }

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        auth.logout();
        router.navigate(['/login'], { queryParams: { expired: true } });
      }
      return throwError(() => err);
    })
  );
};
