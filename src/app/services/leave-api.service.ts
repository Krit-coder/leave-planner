import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Holiday, Leave, LeaveType } from '../models/leave.model';
import { User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class LeaveApiService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.apiUrl}/users`);
  }

  getLeaves(startDate: string, endDate: string): Observable<Leave[]> {
    return this.http.get<Leave[]>(`${this.apiUrl}/leaves`, { params: { startDate, endDate } });
  }

  getHolidays(startDate: string, endDate: string): Observable<Holiday[]> {
    return this.http.get<Holiday[]>(`${this.apiUrl}/holidays`, { params: { startDate, endDate } });
  }

  /** Saves every working day from the first to the last date, and returns the saved days. */
  setLeave(userId: number, startDate: string, endDate: string, type: LeaveType): Observable<Leave[]> {
    return this.http.put<Leave[]>(`${this.apiUrl}/leaves`, { userId, startDate, endDate, type });
  }

  removeLeave(userId: number, startDate: string, endDate: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/leaves`, { params: { userId, startDate, endDate } });
  }
}
