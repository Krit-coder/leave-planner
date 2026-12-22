export interface User {
  id: number;
  name: string;
  role: string;
  location: string;
  module: string;
}

export interface LoginResponse {
  token: string;
  userId: number;
  name: string;
  role: string;
  managerAccess: number;
}
