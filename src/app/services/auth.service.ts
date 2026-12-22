import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private loginUrl = `${environment.apiUrl}/auth/login`;

  constructor(private http: HttpClient) { }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.loginUrl, { email, password }).pipe(
      tap(res => {
        this.logout(); // also leaves guest mode
        const { token, ...user } = res;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
      })
    );
  }

  loginAsGuest() {
    this.logout();
    localStorage.setItem('guest', 'true');
  }

  logout() {
    ['token', 'user', 'guest'].forEach(key => localStorage.removeItem(key));
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  /** True only while the token has not expired. The server still checks it on every request. */
  isLoggedIn(): boolean {
    const token = this.getToken();
    return !!token && this.expiresAt(token) > Date.now();
  }

  isGuest(): boolean {
    return !this.isLoggedIn() && localStorage.getItem('guest') === 'true';
  }

  isManager(): boolean {
    return this.isLoggedIn() && this.getUser().managerAccess === 1;
  }

  /** Managers can edit everyone, others only themselves, guests nobody. */
  canEdit(userId: number): boolean {
    return this.isLoggedIn() && (this.isManager() || this.getUser().userId === userId);
  }

  getUser(): Partial<LoginResponse> {
    return JSON.parse(localStorage.getItem('user') || '{}');
  }

  /** Reads the expiry time (ms) from the middle part of the JWT. 0 if it can't be read. */
  private expiresAt(token: string): number {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return (JSON.parse(atob(payload)).exp ?? 0) * 1000;
    } catch {
      return 0;
    }
  }
}
