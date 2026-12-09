// src/components/auth/ForgotPasswordForm.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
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
import { Loader2, CheckCircle2, ArrowLeft } from "lucide-react";
import { authApi } from "@/api/endpoints/authApi";

interface ForgotPasswordFormProps extends React.ComponentPropsWithoutRef<"div"> {}

export const ForgotPasswordForm = ({
  className,
  ...props
}: ForgotPasswordFormProps) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await authApi.forgotPassword(email);
      setSuccess(true);
    } catch (err: any) {
      console.error("Forgot password request failed:", err);
      setError(err.message || "Something went wrong. Please verify your email.");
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
                Forgot Password
              </CardTitle>
              <CardDescription className="text-gray-400 mt-3 text-sm leading-relaxed">
                Enter your email below to reset your password. We will send you a secure link.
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
                  <Label htmlFor="email" className="text-zinc-200 font-medium">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@company.com.np"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                    className="h-11 px-4 bg-zinc-900/60 border-zinc-800 focus:border-blue-500 text-white rounded-xl placeholder-zinc-600"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full cursor-pointer bg-blue-700 hover:bg-blue-600 text-white shadow-lg active:scale-[0.98] transition-all rounded-xl h-11 font-semibold mt-4"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending Link...
                    </>
                  ) : (
                    "Send Reset Link"
                  )}
                </Button>
              </form>
            </CardContent>
          </>
        ) : (
          <CardContent className="pt-6 pb-6 px-6">
            <div className="text-center flex flex-col items-center gap-8 py-8">
              <div className="bg-green-500/10 p-5 rounded-full border border-green-500/20">
                <CheckCircle2 className="h-14 w-14 text-green-500" />
              </div>

              <div className="space-y-3">
                <h3 className="text-2xl font-bold text-white tracking-tight">Check your email</h3>
                <p className="text-gray-400 text-sm max-w-sm leading-relaxed">
                  We have sent a secure password reset link to <strong className="text-white">{email}</strong>. Please check your inbox and spam folder.
                </p>
              </div>

              <Button
                asChild
                className="w-full cursor-pointer bg-blue-700 hover:bg-blue-600 text-white shadow-lg rounded-xl h-11 font-semibold transition-all mt-4"
              >
                <Link to="/auth">
                  <ArrowLeft className="mr-2 h-4.5 w-4.5" />
                  Go to Login
                </Link>
              </Button>
            </div>
          </CardContent>
        )}
      </div>
    </div>
  );
};
