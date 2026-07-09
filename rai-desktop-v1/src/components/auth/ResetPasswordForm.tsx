// src/components/auth/ResetPasswordForm.tsx
import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { authApi } from "@/api/endpoints/authApi";

interface ResetPasswordFormProps extends React.ComponentPropsWithoutRef<"div"> {}

export default function ResetPasswordForm({
  className,
  ...props
}: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    
    const link = searchParams.get("link");
    if (!link) {
      setError("Invalid or expired password reset link.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await authApi.resetPassword(password, link);
      setSuccess(true);
      
      // Automatically redirect to login after 3.5 seconds
      setTimeout(() => {
        navigate("/auth");
      }, 3500);
    } catch (err: any) {
      console.error("Reset password failed:", err);
      setError(err.message || "Failed to reset password. The link may have expired.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-screen items-center justify-center px-4 py-8",
        className,
      )}
      {...props}
    >
      <div className="w-full max-w-md rounded-2xl border-0 shadow-2xl bg-zinc-950/20 backdrop-blur-sm p-4">
        {!success ? (
          <>
            <div className="px-6 pt-6 pb-2 mb-2">
              <Button
                asChild
                variant="ghost"
                className="cursor-pointer text-gray-400 hover:text-white px-0 hover:bg-transparent transition-colors"
              >
                <Link to="/auth">
                  <ArrowLeft className="h-4.5 w-4.5 mr-2" />
                  <span className="font-medium text-sm">Go to Login</span>
                </Link>
              </Button>
            </div>
            <CardHeader className="text-center pb-6">
              <CardTitle className="text-3xl font-bold text-white tracking-tight">
                Reset Password
              </CardTitle>
              <CardDescription className="text-gray-400 mt-3 text-sm leading-relaxed">
                Enter your new password below to secure your account.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
                {error && (
                  <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-2">
                  <Label htmlFor="password" className="text-zinc-200 font-medium">
                    New Password
                  </Label>
                  <div className="relative w-full">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="********"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={isLoading}
                      className="h-11 pl-4 pr-10 bg-zinc-900/60 border-zinc-800 focus:border-blue-500 text-white rounded-xl placeholder-zinc-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="confirmPassword" className="text-zinc-200 font-medium">
                    Confirm New Password
                  </Label>
                  <div className="relative w-full">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="********"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      disabled={isLoading}
                      className="h-11 pl-4 pr-10 bg-zinc-900/60 border-zinc-800 focus:border-blue-500 text-white rounded-xl placeholder-zinc-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full cursor-pointer bg-blue-700 hover:bg-blue-600 text-white shadow-lg active:scale-[0.98] transition-all rounded-xl h-11 font-semibold mt-4"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Resetting password...
                    </>
                  ) : (
                    "Reset Password"
                  )}
                </Button>
              </form>
            </CardContent>
          </>
        ) : (
          <CardContent className="pt-6 pb-6 px-6">
            <div className="text-center flex flex-col items-center gap-8 py-8">
              <div className="bg-green-500/10 p-5 rounded-full border border-green-500/20 animate-bounce">
                <CheckCircle2 className="h-14 w-14 text-green-500" />
              </div>

              <div className="space-y-3">
                <h3 className="text-2xl font-bold text-white tracking-tight">Success!</h3>
                <p className="text-gray-400 text-sm max-w-sm leading-relaxed">
                  Your password has been successfully reset. Redirecting you to the login screen...
                </p>
              </div>

              <Button
                asChild
                className="w-full cursor-pointer bg-blue-700 hover:bg-blue-600 text-white shadow-lg rounded-xl h-11 font-semibold transition-all mt-4"
              >
                <Link to="/auth">
                  Go to Login
                  <ArrowRight className="ml-2 h-4.5 w-4.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        )}
      </div>
    </div>
  );
}
