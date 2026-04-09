import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import Login from "../pages/auth/Login.jsx";
import Signup from "../pages/auth/Signup.jsx";
import ForgotPassword from "../pages/auth/ForgotPassword.jsx";
import ResetPassword from "../pages/auth/ResetPassword.jsx";
import Overview from "../pages/dashboard/Overview.jsx";
import LivePrediction from "../pages/dashboard/LivePrediction.jsx";
import BatchPrediction from "../pages/dashboard/BatchPrediction.jsx";
import History from "../pages/dashboard/History.jsx";
import Timeline from "../pages/dashboard/Timeline.jsx";
import NotFound from "../pages/NotFound.jsx";
import MainLayout from "../components/layout/MainLayout.jsx";

function Protected({ children }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/signup" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot" element={<ForgotPassword />} />
      <Route path="/reset" element={<ResetPassword />} />

      <Route
        path="/dashboard"
        element={
          <Protected>
            <MainLayout />
          </Protected>
        }
      >
        <Route path="overview" element={<Overview />} />
        <Route path="live" element={<LivePrediction />} />
        <Route path="batch" element={<BatchPrediction />} />
        <Route path="timeline" element={<Timeline />} />
        <Route path="history" element={<History />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
