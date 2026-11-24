import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Navbar from "./components/Navbar";
import { useAuth } from "./context/AuthContext";
import AdminDashboard from "./pages/AdminDashboard";
import GuestDashboard from "./pages/GuestDashboard";
import Login from "./pages/Login";
import MyBookings from "./pages/MyBookings";
import Register from "./pages/Register";

function Home() {
  const { user } = useAuth();
  if (user) {
    return (
      <Navigate
        replace
        to={user.role === "admin" ? "/admin" : "/dashboard"}
      />
    );
  }

  return (
    <main className="container py-5">
      <div className="rounded-4 bg-light p-4 p-md-5">
        <div className="col-lg-8 px-0">
          <p className="text-primary text-uppercase fw-semibold small mb-2">
            Your next stay starts here
          </p>
          <h1 className="display-5 fw-semibold">
            Make yourself at home.
          </h1>
          <p className="lead text-secondary mt-3">
            Browse comfortable rooms and plan a stay that suits you.
          </p>
          {user ? (
            <p className="mb-0">Welcome, {user.full_name}.</p>
          ) : (
            <div className="d-flex flex-wrap gap-2 mt-4">
              <Link className="btn btn-primary" to="/register">
                Create an account
              </Link>
              <Link className="btn btn-outline-primary" to="/login">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function RoleRoute({ role, children }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate replace to="/login" />;
  }
  if (user.role !== role) {
    return (
      <Navigate
        replace
        to={user.role === "admin" ? "/admin" : "/dashboard"}
      />
    );
  }
  return children;
}

function AppRoutes() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route element={<Home />} path="/" />
        <Route element={<Login />} path="/login" />
        <Route element={<Register />} path="/register" />
        <Route
          element={
            <RoleRoute role="guest">
              <GuestDashboard />
            </RoleRoute>
          }
          path="/dashboard"
        />
        <Route
          element={
            <RoleRoute role="guest">
              <MyBookings />
            </RoleRoute>
          }
          path="/bookings"
        />
        <Route
          element={
            <RoleRoute role="admin">
              <AdminDashboard />
            </RoleRoute>
          }
          path="/admin"
        />
        <Route element={<Navigate replace to="/" />} path="*" />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
