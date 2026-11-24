import { Link, NavLink } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary">
      <div className="container">
        <Link className="navbar-brand fw-semibold" to="/">
          Hotel Room Booking
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavigation"
          aria-controls="mainNavigation"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainNavigation">
          <div className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
            {user ? (
              <>
                <NavLink
                  className="nav-link"
                  to={user.role === "admin" ? "/admin" : "/dashboard"}
                >
                  Dashboard
                </NavLink>
                {user.role !== "admin" && (
                  <NavLink className="nav-link" to="/bookings">
                    My bookings
                  </NavLink>
                )}
                <span className="navbar-text">{user.full_name}</span>
                <button
                  className="btn btn-outline-light btn-sm"
                  type="button"
                  onClick={logout}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <NavLink className="nav-link" to="/login">
                  Sign in
                </NavLink>
                <NavLink className="btn btn-light btn-sm" to="/register">
                  Create account
                </NavLink>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
