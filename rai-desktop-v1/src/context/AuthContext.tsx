// src/context/AuthContext.tsx
import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/api/endpoints/authApi";
import FetchClient from "@/api/utils/FetchClient";


function decodeJWT(token: string): any {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error("Failed to decode JWT token", error);
    return null;
  }
}

interface User {
  id: number;
  email: string;
  full_name: string;
  credits: number;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    email: string,
    password: string,
    company_name: string,
    full_name: string,
    phone_number: string,
    accepted_terms: boolean,
    geotechReport?: boolean,
    pdfAnnotator?: boolean,
  ) => Promise<void>;
  logout: () => void;
  isAdmin: boolean;
  userId: number | null;
  geotechReport: boolean;
  pdfAnnotator: boolean;
  hasSettings: boolean | null;
  checkSettingsExist: () => Promise<boolean>;
  setHasSettings: (value: boolean) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [geotechReport, setGeotechReport] = useState<boolean>(false);
  const [pdfAnnotator, setPdfAnnotator] = useState<boolean>(false);
  const [hasSettings, setHasSettings] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  const checkSettingsExist = async () => {
    try {
      const apiClient = FetchClient.create();
      const res = await apiClient.get("/report/settings");
      const data = await res.json();
      const exists = data?.exists === true;
      setHasSettings(exists);
      return exists;
    } catch (e) {
      console.error("Failed to check report settings:", e);
      setHasSettings(false);
      return false;
    }
  };

  const refreshUser = async () => {
    try {
      const meData = await authApi.me();
      const freshUser: User = meData.user ?? meData;
      setUser(freshUser);
      localStorage.setItem("user", JSON.stringify(freshUser));
    } catch (e) {
      console.error("Failed to refresh user:", e);
    }
  };

  // Check for existing session on mount
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");

      if (token && storedUser) {
        try {
          // Verify token is still valid
          const meData = await authApi.me();
          const freshUser: User = meData.user ?? meData;
          setUser(freshUser);
          localStorage.setItem("user", JSON.stringify(freshUser));

          // Decode token to retrieve latest permissions/details
          const decoded = decodeJWT(token);
          const isAdminVal = decoded?.isAdmin === true;
          const userIdVal = decoded?.userId ? Number(decoded.userId) : null;
          const geotechReportVal =
            decoded?.geotechReport === true || decoded?.geotech_report === true;
          const pdfAnnotatorVal =
            decoded?.pdfAnnotator === true || decoded?.pdf_annotator === true;

          localStorage.setItem("isAdmin", String(isAdminVal));
          if (userIdVal !== null) {
            localStorage.setItem("userId", String(userIdVal));
          } else {
            localStorage.removeItem("userId");
          }
          localStorage.setItem("geotechReport", String(geotechReportVal));
          localStorage.setItem("pdfAnnotator", String(pdfAnnotatorVal));

          setIsAdmin(isAdminVal);
          setUserId(userIdVal);
          setGeotechReport(geotechReportVal);
          setPdfAnnotator(pdfAnnotatorVal);

          // Check if settings exist
          const apiClient = FetchClient.create();
          const settingsRes = await apiClient.get("/report/settings");
          const settingsJson = await settingsRes.json();
          setHasSettings(settingsJson?.exists === true);
        } catch {
          // Token invalid, clear storage
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          localStorage.removeItem("isAdmin");
          localStorage.removeItem("userId");
          localStorage.removeItem("geotechReport");
          localStorage.removeItem("pdfAnnotator");
          setGeotechReport(false);
          setPdfAnnotator(false);
          setHasSettings(null);
        }
      } else {
        setHasSettings(null);
      }
      setIsLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await authApi.login({ email, password });
      
      const decoded = decodeJWT(response.token);
      const isAdminVal = decoded?.isAdmin === true;
      const userIdVal = decoded?.userId ? Number(decoded.userId) : null;
      const geotechReportVal =
        decoded?.geotechReport === true || decoded?.geotech_report === true;
      const pdfAnnotatorVal =
        decoded?.pdfAnnotator === true || decoded?.pdf_annotator === true;

      // Store token and user data
      localStorage.setItem("token", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      localStorage.setItem("isAdmin", String(isAdminVal));
      if (userIdVal !== null) {
        localStorage.setItem("userId", String(userIdVal));
      } else {
        localStorage.removeItem("userId");
      }
      localStorage.setItem("geotechReport", String(geotechReportVal));
      localStorage.setItem("pdfAnnotator", String(pdfAnnotatorVal));

      setUser(response.user);
      setIsAdmin(isAdminVal);
      setUserId(userIdVal);
      setGeotechReport(geotechReportVal);
      setPdfAnnotator(pdfAnnotatorVal);

      // Now fetch report settings to check if they exist
      const exists = await checkSettingsExist();

      // Fetch fresh user details (with credits)
      await refreshUser();

      if (!exists) {
        navigate("/setup");
      } else if (geotechReportVal && !pdfAnnotatorVal) {
        navigate("/geotech-report");
      } else if (pdfAnnotatorVal && !geotechReportVal) {
        navigate("/pdf-annotator");
      } else {
        navigate("/");
      }
    } catch (error: any) {
      console.error("Login failed:", error);
      throw new Error(
        error.response?.data?.message ||
          "Login failed. Please check your credentials.",
      );
    }
  };
  function extractApiErrorMessage(error: any): string {
    const fallback = "Something went wrong. Please try again.";

    try {
      const raw =
        error?.response?.data ||
        error?.response?.data?.message ||
        error?.message ||
        error;

      if (!raw) return fallback;

      // If backend sends stringified JSON
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;

      return parsed?.error || parsed?.message || parsed?.detail || fallback;
    } catch {
      return error?.message || fallback;
    }
  }
  const signup = async (
    email: string,
    password: string,
    company_name: string,
    full_name: string,
    phone_number: string = "",
    accepted_terms: boolean = false,
    geotechReport?: boolean,
    pdfAnnotator?: boolean,
  ) => {
    try {
      await authApi.register({
        email,
        password,
        company_name,
        full_name,
        phone_number,
        accepted_terms,
        geotech_report: geotechReport,
        pdf_annotator: pdfAnnotator,
      });
      // Do not navigate here; let the caller handle post-registration flow
    } catch (error: any) {
      console.error("Signup failed:", error);

      throw new Error(extractApiErrorMessage(error));
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("isAdmin");
    localStorage.removeItem("userId");
    localStorage.removeItem("geotechReport");
    localStorage.removeItem("pdfAnnotator");
    setUser(null);
    setIsAdmin(false);
    setUserId(null);
    setGeotechReport(false);
    setPdfAnnotator(false);
    setHasSettings(null);
    navigate("/auth");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        signup,
        logout,
        isAdmin,
        userId,
        geotechReport,
        pdfAnnotator,
        hasSettings,
        checkSettingsExist,
        setHasSettings,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
