import { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { LoginForm } from "./components/auth/SigninForm";
import { SignupForm } from "./components/auth/SignupForm";
import "./App.css";
import ProjectFileListing from "@/pages/ProjectFileList";
import { Loader2 } from "lucide-react";
import PdfViewer from "./pages/PdfViewer";
import ProjectListing from "./pages/ProjectListing";
import Dashboard from "./pages/Dashboard";
import BlogList from "./pages/BlogList";
import BlogForm from "./pages/BlogForm";
import AdminOverview from "./pages/AdminOverview";
import UserLog from "./pages/UserLog";
import AdminUserProjects from "./pages/AdminUserProjects";
import GeoTechReport from "./pages/GeoTechReport";
import GeoTechProjectList from "./pages/GeoTechProjectList";
import GeoTechReportDetail from "./pages/GeoTechReportDetail";
import PdfAnnotatorProjects from "./pages/PdfAnnotatorProjects";
import ReportSettings from "@/pages/ReportSettings";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentCancel from "./pages/PaymentCancel";
import SetupSettings from "./pages/SetupSettings";
import AuthenticatedLayout from "./components/layout/AuthenticatedLayout";

function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [isTermsStep, setIsTermsStep] = useState(false);

  return (
    <div className="flex min-h-screen flex-1">
      {/* Left Side — Form */}
      <div className={`flex items-center justify-center transition-all duration-300 ${isTermsStep ? "flex-1" : "flex-1"}`}>
        <div className={`w-full px-6 ${isTermsStep ? "max-w-4xl" : "max-w-md"} transition-all duration-300`}>
          {isLogin ?
            <LoginForm onSwitchToSignup={() => setIsLogin(false)} />
          : <SignupForm
              onSwitchToLogin={() => {
                setIsLogin(true);
                setIsTermsStep(false);
              }}
              onTermsStepChange={setIsTermsStep}
            />
          }
        </div>
      </div>

      {/* Right Side — decorative panel */}
      <div className="relative hidden w-1/2 lg:flex flex-col items-center justify-center overflow-hidden"
        style={{
          background: "linear-gradient(135deg, oklch(0.18 0.025 255) 0%, oklch(0.22 0.03 265) 40%, oklch(0.26 0.025 250) 70%, oklch(0.20 0.04 240) 100%)"
        }}
      >
        {/* Subtle geometric accent */}
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: "radial-gradient(circle at 30% 50%, oklch(0.7 0.08 255) 0%, transparent 60%), radial-gradient(circle at 75% 20%, oklch(0.65 0.09 85) 0%, transparent 50%)"
          }}
        />
        {/* Brand watermark */}
        <div className="relative z-10 flex flex-col items-center gap-4 select-none">
          <div className="h-16 w-16 rounded-2xl flex items-center justify-center"
            style={{ background: "oklch(0.35 0.07 255 / 60%)", border: "1px solid oklch(0.5 0.06 255 / 30%)" }}
          >
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="oklch(0.78 0.055 255)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <p className="text-2xl font-semibold tracking-tight" style={{ color: "oklch(0.88 0.008 240)" }}>Geotech AI</p>
          <p className="text-sm text-center max-w-xs" style={{ color: "oklch(0.60 0.012 250)" }}>
            AI-powered geotechnical report analysis and document review
          </p>
        </div>
      </div>
    </div>
  );
}

function SettingsGuard({ children }: { children: React.ReactNode }) {
  const { user, hasSettings, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (hasSettings === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Checking settings status...</p>
        </div>
      </div>
    );
  }

  if (hasSettings === false) {
    return <Navigate to="/setup" replace />;
  }

  return <>{children}</>;
}

function SetupRoute({ children }: { children: React.ReactNode }) {
  const { user, hasSettings, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (hasSettings === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (hasSettings === true) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

import { Toaster } from "@/components/ui/toaster";
import VerifyPage from "./pages/VerifyPage";
import ForgotPage from "./pages/ForgotPage";
import ResetPage from "./pages/ResetPage";

export default function App() {
  return (
    <>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/auth"
          element={
            <PublicRoute>
              <AuthPage />
            </PublicRoute>
          }
        />
        <Route
          path="/auth/verify"
          element={
            <PublicRoute>
              <VerifyPage />
            </PublicRoute>
          }
        />
        <Route
          path="/auth/forgot"
          element={
            <PublicRoute>
              <ForgotPage />
            </PublicRoute>
          }
        />
        <Route
          path="/auth/reset"
          element={
            <PublicRoute>
              <ResetPage />
            </PublicRoute>
          }
        />

        {/* Setup Route */}
        <Route
          path="/setup"
          element={
            <SetupRoute>
              <SetupSettings />
            </SetupRoute>
          }
        />

        {/* Protected Routes wrapped in Authenticated Layout and Guard */}
        <Route
          element={
            <SettingsGuard>
              <AuthenticatedLayout />
            </SettingsGuard>
          }
        >
          <Route path="/" element={<ProjectListing />} />
          <Route path="/pdf-annotator" element={<PdfAnnotatorProjects />} />
          <Route path="/project/:id" element={<ProjectFileListing />} />
          <Route path="/geotech-report" element={<GeoTechReport />} />
          <Route path="/geotech-report/:id" element={<GeoTechReportDetail />} />
          <Route path="/geotech-projects" element={<GeoTechProjectList />} />
          <Route path="/report-settings" element={<ReportSettings />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminOverview />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/user-log"
            element={
              <AdminRoute>
                <UserLog />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/users/:userId/projects"
            element={
              <AdminRoute>
                <AdminUserProjects />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <AdminRoute>
                <Dashboard />
              </AdminRoute>
            }
          />
          <Route
            path="/blog"
            element={
              <AdminRoute>
                <BlogList />
              </AdminRoute>
            }
          />
          <Route
            path="/blog/create"
            element={
              <AdminRoute>
                <BlogForm />
              </AdminRoute>
            }
          />
          <Route
            path="/blog/:id"
            element={
              <AdminRoute>
                <BlogForm />
              </AdminRoute>
            }
          />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/cancel" element={<PaymentCancel />} />
        </Route>

        {/* Full-screen protected PDF views */}
        <Route
          path="/pdf-viewer/:id"
          element={
            <SettingsGuard>
              <PdfViewer />
            </SettingsGuard>
          }
        />
        <Route
          path="/pdf-viewer"
          element={
            <SettingsGuard>
              <PdfViewer />
            </SettingsGuard>
          }
        />

        {/* Catch all - redirect to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
