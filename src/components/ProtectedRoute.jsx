
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({
  children,
  allowedRoles = [],
}) {
  const { user } = useAuth();
  const location = useLocation();

  // Check login status
  if (!user) {
    let loginPath = "/login";

    if (location.pathname.startsWith("/admin")) {
      loginPath = "/admin";
    } else if (location.pathname.startsWith("/super-admin")) {
      loginPath = "/super-admin/login";
    } else if (location.pathname.startsWith("/delivery")) {
      loginPath = "/delivery/login";
    }

    return (
      <Navigate
        to={loginPath}
        replace
        state={{ from: location }}
      />
    );
  }

  const role = user.role;

  // Check allowed role
  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  ) {
    switch (role) {
      case "user":
        return <Navigate to="/" replace />;

      case "admin":
        return <Navigate to="/admin/dashboard" replace />;

      case "super_admin":
        return <Navigate to="/super-admin" replace />;

      case "delivery":
        return <Navigate to="/delivery" replace />;

      default:
        return <Navigate to="/login" replace />;
    }
  }

  return children;
}
