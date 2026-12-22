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
  '1HF': 'First Half',
  '2HF': 'Second Half'
};

const CLICK_ORDER: LeaveType[] = ['P', '1HF', '2HF', 'U'];

/** What one click on a calendar cell changes the leave to. null = remove it. */
export function nextLeaveType(current: LeaveType | undefined): LeaveType | null {
  if (!current) {
    return CLICK_ORDER[0];
  }
  return CLICK_ORDER[CLICK_ORDER.indexOf(current) + 1] ?? null;
}
