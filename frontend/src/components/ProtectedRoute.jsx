import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/ProtectedRoute.css';

export default function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="protected-route__loading" role="status" aria-live="polite">
        <span className="protected-route__spinner" aria-hidden="true" />
        <p className="protected-route__text">Checking your session...</p>
      </div>
    );
  }

  if (status !== 'authed') {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          notice: 'Please log in to view that page.',
        }}
      />
    );
  }

  return children || <Outlet />;
}
