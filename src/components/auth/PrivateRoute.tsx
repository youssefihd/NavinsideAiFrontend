// FILE: src/components/auth/PrivateRoute.tsx
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useMsal } from "@azure/msal-react";

export function PrivateRoute() {
  const location = useLocation();
  const { inProgress } = useMsal();

  // Wait only for MSAL redirect handling (fine to keep)
  if (inProgress !== "none") {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="text-sm text-slate-600">Checking session…</div>
      </div>
    );
  }

  // ✅ AUTH SOURCE OF TRUTH = your backend token
  const token = localStorage.getItem("accessToken"); // change key if different
  const companyId = localStorage.getItem("companyId");

  const isAuthed = !!token && !!companyId; // or just !!token if companyId not required

  if (!isAuthed) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}