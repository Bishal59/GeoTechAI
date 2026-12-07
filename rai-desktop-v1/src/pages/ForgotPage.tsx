// src/pages/ForgotPage.tsx
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPage() {
  return (
    <div className="flex min-h-screen flex-1 bg-black">
      {/* Left Side — Content */}
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-md">
          <ForgotPasswordForm />
        </div>
      </div>

      {/* Right Side — decorative panel */}
      <div className="relative hidden w-1/2 lg:flex flex-col items-center justify-center overflow-hidden"
        style={{ background: "linear-gradient(135deg, oklch(0.18 0.025 255) 0%, oklch(0.22 0.03 265) 40%, oklch(0.26 0.025 250) 70%, oklch(0.20 0.04 240) 100%)" }}
      >
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle at 30% 50%, oklch(0.7 0.08 255) 0%, transparent 60%), radial-gradient(circle at 75% 20%, oklch(0.65 0.09 85) 0%, transparent 50%)" }}
        />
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
