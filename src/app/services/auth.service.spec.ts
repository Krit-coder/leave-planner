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
    expect(service.isLoggedIn()).toBeTrue();
    storeLogin(2, 0, -1);
    expect(service.isLoggedIn()).toBeFalse();
    localStorage.setItem('token', 'broken');
    expect(service.isLoggedIn()).toBeFalse();
  });

  it('lets users edit themselves, managers edit everyone and guests nobody', () => {
    storeLogin(2, 0);
    expect(service.canEdit(2)).toBeTrue();
    expect(service.canEdit(3)).toBeFalse();
    storeLogin(1, 1);
    expect(service.canEdit(3)).toBeTrue();
    service.loginAsGuest();
    expect(service.canEdit(1)).toBeFalse();
  });

  it('leaves guest mode after a login', () => {
    service.loginAsGuest();
    service.login('user@demo.com', 'pw').subscribe();
    const token = `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 60 }))}.s`;
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/auth/login'))
      .flush({ token, userId: 2, name: 'A', role: 'Developer', managerAccess: 0 });

    expect(service.isLoggedIn()).toBeTrue();
    expect(service.isGuest()).toBeFalse();
    expect(localStorage.getItem('guest')).toBeNull();
  });
});
