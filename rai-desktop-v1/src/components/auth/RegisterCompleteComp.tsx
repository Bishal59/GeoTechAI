import { useSearchParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { authApi } from "@/api/endpoints/authApi";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export function RegisterCompleteComp() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [message, setMessage] = useState("Verifying your account...");

  useEffect(() => {
    const handleVerify = async () => {
      const link = searchParams.get("link");
      if (!link) {
        setStatus("error");
        setMessage("Invalid verification link.");
        return;
      }

      try {
        await authApi.verify(link);
        setStatus("success");
        setMessage("Your Account Successfully Verified");

        // Auto redirect after 3 seconds
        const timer = setTimeout(() => {
          navigate("/auth");
        }, 3000);

        return () => clearTimeout(timer);
      } catch (error: any) {
        console.error("Verification error:", error);
        setStatus("error");
        setMessage(error.message || "An error occurred during verification.");
      }
    };

    handleVerify();
  }, [searchParams, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-6 text-center p-8"
    >
      <div className="flex flex-col items-center gap-4">
        {status === "loading" && (
          <div className="bg-blue-500/10 p-4 rounded-full">
            <Loader2 className="h-12 w-12 text-blue-500 animate-spin" />
          </div>
        )}
        {status === "success" && (
          <div className="bg-green-500/10 p-4 rounded-full">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
          </div>
        )}
        {status === "error" && (
          <div className="bg-red-500/10 p-4 rounded-full">
            <XCircle className="h-12 w-12 text-red-500" />
          </div>
        )}

        <h1 className="text-3xl font-bold text-white tracking-tight">
          {message}
        </h1>

        {status === "success" && (
          <p className="text-gray-400">
            Redirecting you to login in a few seconds...
          </p>
        )}
      </div>

      {(status === "success" || status === "error") && (
        <Button
          onClick={() => navigate("/auth")}
          className="mt-4 bg-blue-700 hover:bg-blue-800 text-white px-8 h-11"
        >
          Go to Login
        </Button>
      )}
    </motion.div>
  );
}
