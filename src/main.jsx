import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import "./styles.css";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthPage } from "./pages/AuthPages";
import { DashboardPage } from "./pages/DashboardPage";
import { JobsPage } from "./pages/JobsPage";
import { JobFormPage } from "./pages/JobFormPage";
import { JobDetailPage } from "./pages/JobDetailPage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { CandidateDetailPage } from "./pages/CandidateDetailPage";
import { ApplicationsPage } from "./pages/ApplicationsPage";
import { InterviewsPage } from "./pages/InterviewsPage";
import { ProfileSettingsPage } from "./pages/ProfileSettingsPage";
import { ResumeParserPage } from "./pages/ResumeParserPage";
import { MatchingPage } from "./pages/MatchingPage";
import { QuestionGeneratorPage } from "./pages/QuestionGeneratorPage";
import { AssistantPage } from "./pages/AssistantPage";
import { CommunicationsPage } from "./pages/CommunicationsPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CareerPortalPage } from "./pages/CareerPortalPage";
import { TeamCollaborationPage } from "./pages/TeamCollaborationPage";
import { OffersPage } from "./pages/OffersPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { EnterpriseAdminPage } from "./pages/EnterpriseAdminPage";

function ProtectedRoute({ roles, children }) {
  const { user, isStaff } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles) {
    const allowsStaff = roles.includes("hr") || roles.includes("admin");
    if (roles.includes(user.role) || (allowsStaff && isStaff)) {
      return children;
    }
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={user ? "/dashboard" : "/login"} replace />}
      />
      <Route path="/careers" element={<CareerPortalPage />} />
      <Route path="/careers/:id" element={<CareerPortalPage />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <AuthPage mode="login" />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <AuthPage mode="register" />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/jobs"
        element={
          <ProtectedRoute>
            <JobsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/jobs/:id"
        element={
          <ProtectedRoute>
            <JobDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/job/new"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <JobFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/job/edit/:id"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <JobFormPage edit />
          </ProtectedRoute>
        }
      />
      <Route
        path="/candidates"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <CandidatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/candidates/:id"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <CandidateDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications"
        element={
          <ProtectedRoute>
            <ApplicationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/interviews"
        element={
          <ProtectedRoute>
            <InterviewsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/resume-parser"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <ResumeParserPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/matching"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <MatchingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/question-generator"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <QuestionGeneratorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/assistant"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <AssistantPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communications"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <CommunicationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/collaboration"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <TeamCollaborationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/offers"
        element={
          <ProtectedRoute>
            <OffersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents"
        element={
          <ProtectedRoute>
            <DocumentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/enterprise"
        element={
          <ProtectedRoute roles={["hr", "admin"]}>
            <EnterpriseAdminPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfileSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <ProfileSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
