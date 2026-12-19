export type Role =
  | 'SUPER_ADMIN'
  | 'BRANCH_MANAGER'
  | 'COUNSELLOR'
  | 'FRONT_DESK'
  | 'VISA_OFFICER';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string | null;
  branchCode: string | null; // MELBOURNE | HYDERABAD
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  BRANCH_MANAGER: 'Branch Manager',
  COUNSELLOR: 'Counsellor',
  FRONT_DESK: 'Front Desk',
  VISA_OFFICER: 'Visa Officer',
};

export function isSuperAdmin(user?: { role?: string | null; email?: string | null } | null): boolean {
  if (!user) return false;
  if (String(user.email || '').toLowerCase() === 'ali@nexgenconsultants.com.au') return false;
  return user.role === 'SUPER_ADMIN';
}

export function isAdminRole(user?: SessionUser | null): boolean {
  return user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER';
}

export function canAccessFinancials(user?: { role?: string | null; email?: string | null } | null): boolean {
  return isSuperAdmin(user);
}

export function canAccessAudit(user?: SessionUser | null): boolean {
  return user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER';
}

export function canAccessWhatsAppOffshore(user?: SessionUser | null): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  return user.branchCode === 'HYDERABAD' || user.role === 'FRONT_DESK';
}

export function getBranchFilter(user?: SessionUser | null) {
  if (!user) return { branchId: '__NONE__' };
  if (user.role === 'SUPER_ADMIN') return {};
  if (user.branchId) return { branchId: user.branchId };
  return {};
}

export function canEditRecord(user: SessionUser | null | undefined, recordBranchId?: string | null): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (!recordBranchId) return true;
  return user.branchId === recordBranchId;
}
