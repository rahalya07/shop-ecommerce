import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

// Wrap a page in <ProtectedRoute> to require login, or <ProtectedRoute role="admin"> for admins only.
export default function ProtectedRoute({ role, children }) {
  const user = useSelector((state) => state.auth.user);
  const location = useLocation();

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;

  return children;
}
