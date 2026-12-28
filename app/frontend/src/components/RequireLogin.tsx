import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useLoggedIn } from '../auth';

// Shows the page only to logged in customers. Others go to the login page first, and then come
// back. This is only for comfort: the real check is in the backend.
export function RequireLogin({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  if (!useLoggedIn()) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  return children;
}
