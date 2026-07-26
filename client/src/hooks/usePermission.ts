import { useSelector } from 'react-redux';
import { type RootState } from '../store';

/**
 * Custom React hook to check if the authenticated user has a specific permission.
 * Useful for conditionally hiding/showing buttons and layout areas.
 * 
 * @param permission The permission key string to verify (e.g. 'employees.create')
 * @returns boolean True if user has the permission, otherwise false
 */
export function usePermission(permission: string): boolean {
  const user = useSelector((state: RootState) => state.auth.user);
  if (!user) {
    return false;
  }
  return user.permissions.includes(permission);
}

export default usePermission;
