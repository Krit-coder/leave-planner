import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Lets logged-in users and guests in. Everyone else goes to the login page. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn() || auth.isGuest()) {
    return true;
  }
  // A leftover token means the session ran out, so the login page can say so
  const queryParams = auth.getToken() ? { expired: true } : {};
  auth.logout();
  return router.createUrlTree(['/login'], { queryParams });
};
