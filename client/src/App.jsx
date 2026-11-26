import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";
import PublicBooking from "./pages/booking/PublicBooking";
import BookingFlow from "./pages/booking/BookingFlow";
import PatientDashboard from "./pages/patient/PatientDashboard";
import MyAppointments from "./pages/patient/MyAppointments";
import MedicalRecords from "./pages/patient/MedicalRecords";
import PatientProfile from "./pages/patient/PatientProfile";
import DoctorDashboard from "./pages/doctor/DoctorDashboard";
import DoctorRequests from "./pages/doctor/DoctorRequests";
import DoctorSchedule from "./pages/doctor/DoctorSchedule";
import DoctorProfile from "./pages/doctor/DoctorProfile";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ManageUsers from "./pages/admin/ManageUsers";
import AllAppointments from "./pages/admin/AllAppointments";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/book" element={<PublicBooking />} />

        <Route element={<ProtectedRoute roles={["patient"]} />}>
          <Route path="/patient" element={<DashboardLayout />}>
            <Route index element={<PatientDashboard />} />
            <Route path="book" element={<BookingFlow embedded />} />
            <Route path="appointments" element={<MyAppointments />} />
            <Route path="records" element={<MedicalRecords />} />
            <Route path="profile" element={<PatientProfile />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={["doctor"]} />}>
          <Route path="/doctor" element={<DashboardLayout />}>
            <Route index element={<DoctorDashboard />} />
            <Route path="appointments" element={<DoctorRequests />} />
            <Route path="schedule" element={<DoctorSchedule />} />
            <Route path="profile" element={<DoctorProfile />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={["admin"]} />}>
          <Route path="/admin" element={<DashboardLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<ManageUsers />} />
            <Route path="appointments" element={<AllAppointments />} />
          </Route>
        </Route>

        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
