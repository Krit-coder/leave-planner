/** P = planned, U = unplanned, 1HF / 2HF = first / second half. Same codes as the backend. */
export type LeaveType = 'P' | 'U' | '1HF' | '2HF';

export interface Leave {
  userId: number;
  leaveDate: string; // YYYY-MM-DD
  type: LeaveType;
}

export interface Holiday {
  date: string; // YYYY-MM-DD
  name: string;
}

export const LEAVE_LABELS: Record<LeaveType, string> = {
  P: 'Planned',
  U: 'Unplanned',
  '1HF': 'First half',
  '2HF': 'Second half'
};
