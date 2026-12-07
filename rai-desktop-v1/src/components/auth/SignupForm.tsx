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
  const [completed, setCompleted] = useState(false);

  const handleTermsStepChange = (val: boolean) => {
    onTermsStepChange?.(val);
  };

  return (
    <div
      className={cn(
        "flex flex-col w-full px-4",
        className,
      )}
      {...props}
    >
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
  );
};
