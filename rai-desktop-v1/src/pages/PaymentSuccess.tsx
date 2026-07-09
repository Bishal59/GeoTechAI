import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, ArrowRight, CreditCard, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";

export default function PaymentSuccess() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [countdown, setCountdown] = useState(5);
  const { refreshUser } = useAuth();
  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate("/");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [navigate]);

  return (
    <div className="relative flex flex-1 w-full items-center justify-center bg-radial from-gray-900 to-black p-4 overflow-hidden">
      {/* Dynamic Background Gradients */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-[40%] -left-[20%] h-[80%] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute -bottom-[40%] -right-[20%] h-[80%] w-[60%] rounded-full bg-blue-500/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md"
      >
        <Card className="border border-emerald-500/20 bg-black/60 shadow-2xl backdrop-blur-xl">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 260,
                  damping: 20,
                  delay: 0.1,
                }}
                className="relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.2)]"
              >
                <CheckCircle2 className="h-10 w-10 animate-[pulse_2s_infinite]" />
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="absolute -right-1 -top-1 text-yellow-400"
                >
                  <Sparkles className="h-5 w-5 animate-spin-slow" />
                </motion.div>
              </motion.div>
            </div>
            <CardTitle className="text-3xl font-extrabold tracking-tight text-white">
              Payment Successful!
            </CardTitle>
            <CardDescription className="text-gray-400 text-sm mt-1">
              Your credits have been added and are ready to use
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 text-center px-8">
            <p className="text-gray-300 text-base leading-relaxed">
              Thank you for your payment. Your balance has been updated successfully. You can now use your credits to run geotechnical reports and markup PDF documents.
            </p>

            {sessionId && (
              <div className="rounded-lg border border-gray-800 bg-gray-900/50 p-3 text-left">
                <span className="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                  Transaction ID
                </span>
                <span className="block font-mono text-xs text-gray-400 truncate mt-0.5">
                  {sessionId}
                </span>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground bg-emerald-500/5 py-2 px-4 rounded-full border border-emerald-500/10">
              <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
              <span>Credits credited instantly to your account</span>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3 px-8 pb-8">
            <Button
              onClick={() => navigate("/")}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-semibold shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all duration-300 group"
            >
              Go to Dashboard
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <p className="text-center text-xs text-gray-500">
              Redirecting to dashboard in <span className="font-semibold text-emerald-400 font-mono">{countdown}</span> seconds...
            </p>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
