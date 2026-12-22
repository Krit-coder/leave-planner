import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Mock } from 'vitest';
import { storeLogin } from '../testing/session';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let navigate: Mock;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => localStorage.clear());

  it('sends a valid token and leaves out an expired one', () => {
    const token = storeLogin(2, 0);
    http.get('/api/leaves').subscribe();
    expect(backend.expectOne('/api/leaves').request.headers.get('Authorization')).toBe(`Bearer ${token}`);

    storeLogin(2, 0, -1);
    http.get('/api/users').subscribe();
    expect(backend.expectOne('/api/users').request.headers.has('Authorization')).toBe(false);
  });

  it('goes to the login page when the server answers 401', () => {
    storeLogin(2, 0);
    http.put('/api/leaves', {}).subscribe({ error: () => { } });
    backend.expectOne('/api/leaves').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { expired: true } });
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('does not redirect on a wrong password', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => { } });
    backend.expectOne('/api/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
  });
});
