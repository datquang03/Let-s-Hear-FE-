import { Navigate, useLocation } from "react-router-dom";
import DashboardLayout from "../../layouts/DashboardLayout";
import MainLayout from "../../layouts/MainLayout";
import useAuth from "../../contexts/useAuth";

export default function AccountShell() {
  const { currentUser, isLoading } = useAuth();
  const { pathname, search } = useLocation();
  if (!currentUser && isLoading) return <main className="personal-space">
    <p className="space-loading" role="status">Đang tải tài khoản…</p>
  </main>;
  if (!currentUser) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return currentUser.role === "admin" ? <DashboardLayout /> : <MainLayout />;
}
