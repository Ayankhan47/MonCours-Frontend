import { Routes, Route, Navigate } from "react-router-dom";

import Register from "./pages/auth/Register";
import Login from "./pages/auth/Login";
import Unauthorized from "./pages/Unauthorized";
import StudentDashboard from "./pages/student/StudentDashboard";
import CourseDetails from "./pages/course/CourseDetails";
import LessonPlayer from "./pages/lesson/LessonPlayer";
import AdminDashboard from "./pages/admin/AdminDashboard";
import InstructorDashboard from "./pages/instructor/InstructorDashboard";

import ProtectedRoute from "./routes/ProtectedRoute";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />

        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/course-details"
          element={
            <ProtectedRoute allowedRoles={["student", "instructor"]}>
              <CourseDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/lesson-player"
          element={
            <ProtectedRoute allowedRoles={["student", "instructor"]}>
              <LessonPlayer />
            </ProtectedRoute>
          }
        />

        <Route
          path="/instructor"
          element={
            <ProtectedRoute allowedRoles={["instructor"]}>
              <InstructorDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/pending-instructor"
          element={
            <ProtectedRoute allowedRoles={["pending_instructor"]}>
              <h1>Instructor Approval Pending</h1>
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;
