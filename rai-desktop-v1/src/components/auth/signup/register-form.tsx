"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TermsContent } from "./TermsContent";


interface RegisterFormProps {
  organizationName: string;
  fullName: string;
  phoneNumber: string;
  geotechReport: boolean;
  pdfAnnotator: boolean;
  onBack: () => void;
  onTermsStepChange?: (isTerms: boolean) => void;
  onCompleted?: (completed: boolean) => void;
  onSwitchToLogin?: () => void;
}

function extractApiError(err: any): string {
  const fallback = err;

  try {
    const raw = err?.message || err;

    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;

    if (parsed?.error) return parsed.error;
    if (parsed?.message) return parsed.message;

    return fallback;
  } catch {
    return err?.message || fallback;
  }
}

export function RegisterForm({
  organizationName,
  fullName,
  phoneNumber,
  geotechReport,
  pdfAnnotator,
  onBack,
  onTermsStepChange,
  onCompleted,
  onSwitchToLogin,
}: RegisterFormProps) {
  const { signup } = useAuth();

  const [step, setStep] = useState<"credentials" | "terms">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email || !password) return;
    setStep("terms");
    onTermsStepChange?.(true);
  };

  const handleSignup = async () => {
    setError("");
    setIsLoading(true);

    try {
      await signup(
        email,
        password,
        organizationName,
        fullName,
        phoneNumber,
        acceptedTerms,
        geotechReport,
        pdfAnnotator,
      );
      // Show the confirmation screen instead of a toast
      setCompleted(true);
      onCompleted?.(true);
      setStep("credentials");
    } catch (err: any) {
      setError(extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  };



  // inform parent of completed state changes
  useEffect(() => {
    onCompleted?.(completed);
  }, [completed, onCompleted]);

  if (completed) {
    return (
      <div className="flex flex-col items-center gap-6 text-center p-8">
        <div className="bg-green-500/10 p-4 rounded-full">
          <CheckCircle2 className="h-12 w-12 text-green-500" />
        </div>

        <h1 className="text-5xl font-bold text-white">Activate Your Account</h1>

        <p className="text-xl text-gray-300 max-w-lg">
          Please check your email (and spam) to verify your account before logging in.
        </p>

        <div className="flex items-center gap-4">
          <Button
            onClick={() => onSwitchToLogin?.()}
            className="mt-4 bg-blue-700 hover:bg-blue-800 text-white px-6 h-11"
          >
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  if (step === "terms") {
    return (
      <div className="flex flex-col gap-6 relative w-full">
        <div>
          <Button
            type="button"
            variant="ghost"
            className="cursor-pointer text-gray-400 hover:text-white"
            onClick={() => {
              setStep("credentials");
              onTermsStepChange?.(false);
            }}
            disabled={isLoading}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </div>

        <div className="flex flex-col items-center gap-2 text-center pt-2">
          <h1 className="text-2xl font-bold text-white">Terms of Service</h1>
          <p className="text-sm text-gray-400">
            Please review and accept our terms to continue.
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-6 max-h-[50vh] overflow-y-auto custom-scrollbar">
          <TermsContent />
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-start space-x-3 mt-2">
            <input
              type="checkbox"
              id="terms"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-zinc-800 bg-zinc-900 accent-blue-600 cursor-pointer"
              disabled={isLoading}
            />

            <Label
              htmlFor="terms"
              className="text-sm text-gray-300 font-normal leading-relaxed cursor-pointer"
            >
              I have read, understood, and accept the Geotech AI Terms of Service
              and Cloud Services & SaaS Agreement.
            </Label>
          </div>

          <Button
            type="button"
            onClick={handleSignup}
            className="w-full bg-blue-700 hover:bg-blue-800 text-white mt-2"
            disabled={isLoading || !acceptedTerms}
          >
            {isLoading ?
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating account...
              </>
            : "Accept & Create Account"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleContinue} className="flex flex-col gap-6 relative">
      <div>
        <Button
          type="button"
          variant="ghost"
          className="cursor-pointer text-gray-400 hover:text-white"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
      </div>

      <div className="flex flex-col items-center gap-2 text-center pt-8">
        <h1 className="text-2xl font-bold text-white">Create your account</h1>
        <p className="text-sm text-gray-400">
          Setting up for{" "}
          <span className="text-white font-medium">{organizationName}</span>
        </p>
      </div>

      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label className="text-white">Email Address</Label>
          <Input
            type="email"
            placeholder="aarav@company.com.np"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            className="bg-zinc-900 border-zinc-800 text-white"
          />
        </div>

        <div className="grid gap-2">
          <Label className="text-white">Password</Label>

          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              className="bg-zinc-900 border-zinc-800 text-white pr-10"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            >
              {showPassword ?
                <EyeOff className="h-4 w-4" />
              : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full bg-blue-700 hover:bg-blue-800 text-white"
          disabled={!email || !password}
        >
          Continue
        </Button>
      </div>
    </form>
  );
}
