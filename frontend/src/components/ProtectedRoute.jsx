import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// No token -> "/". Token but wrong role -> `fallback` (default /my-parcels).
export default function ProtectedRoute({ children, role, fallback = '/my-parcels' }) {
  const { token, role: myRole } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  if (role && myRole !== role) return <Navigate to={fallback} replace />;
  return children;
}
