import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { storeLogin } from '../testing/session';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => localStorage.clear());

  it('treats an expired or broken token as logged out', () => {
    storeLogin(2, 0, 60);
    expect(service.isLoggedIn()).toBe(true);
    storeLogin(2, 0, -1);
    expect(service.isLoggedIn()).toBe(false);
    localStorage.setItem('token', 'broken');
    expect(service.isLoggedIn()).toBe(false);
  });

  it('lets users edit themselves, managers edit everyone and guests nobody', () => {
    storeLogin(2, 0);
    expect(service.canEdit(2)).toBe(true);
    expect(service.canEdit(3)).toBe(false);
    storeLogin(1, 1);
    expect(service.canEdit(3)).toBe(true);
    service.loginAsGuest();
    expect(service.canEdit(1)).toBe(false);
  });

  it('leaves guest mode after a login', () => {
    service.loginAsGuest();
    service.login('user@demo.com', 'pw').subscribe();
    const token = `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 60 }))}.s`;
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/auth/login'))
      .flush({ token, userId: 2, name: 'A', role: 'Developer', managerAccess: 0 });

    expect(service.isLoggedIn()).toBe(true);
    expect(service.isGuest()).toBe(false);
    expect(localStorage.getItem('guest')).toBeNull();
  });
});
