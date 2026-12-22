export type UserRole = 'admin' | 'user';

export interface UserAccount {
  id: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
}
