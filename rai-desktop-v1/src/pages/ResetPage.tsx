// src/pages/ResetPage.tsx
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export default function ResetPage() {
  return (
    <div className="flex min-h-screen flex-1 bg-black">
      {/* Left Side — Content */}
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-md">
          <ResetPasswordForm />
        </div>
      </div>

      {/* Right Side — Image */}
      <div className="relative hidden w-1/2 bg-muted lg:block">
        <img
          src="https://i.pinimg.com/1200x/d2/99/7f/d2997fd3312056df09cbf0f6f33a989b.jpg"
          alt="Authentication Background"
          className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.3]"
        />
      </div>
    </div>
  );
}
