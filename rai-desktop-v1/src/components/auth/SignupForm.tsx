// src/components/auth/SignupForm.tsx
import { useState } from "react";
import { cn } from "@/lib/utils";
import { MultiStepRegister } from "./signup/multi-step-register";

interface SignupFormProps extends React.ComponentPropsWithoutRef<"div"> {
  onSwitchToLogin?: () => void;
  onTermsStepChange?: (isTerms: boolean) => void;
}

export const SignupForm = ({
  className,
  onSwitchToLogin,
  onTermsStepChange,
  ...props
}: SignupFormProps) => {
  const [isTerms, setIsTerms] = useState(false);
  const [completed, setCompleted] = useState(false);

  const handleTermsStepChange = (val: boolean) => {
    setIsTerms(val);
    onTermsStepChange?.(val);
  };

  return (
    <div
      className={cn(
        "flex min-h-screen items-center justify-center bg-black px-4",
        className,
      )}
      {...props}
    >
      <div className={cn(
        "w-full rounded-2xl border-0 bg-transparent transition-all duration-300",
        isTerms ? "max-w-4xl" : "max-w-md"
      )}>
        <MultiStepRegister onTermsStepChange={handleTermsStepChange} onCompleted={(v) => setCompleted(v)} onSwitchToLogin={onSwitchToLogin} />

        {!completed && (
          <div className="mt-6 text-center text-sm text-gray-400">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="cursor-pointer font-medium text-blue-700 hover:underline"
            >
              Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
