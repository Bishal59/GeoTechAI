import { useNavigate } from "react-router-dom";
import { AlertCircle, Home } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PaymentCancel() {
  const navigate = useNavigate();

  return (
    <div className="relative flex flex-1 w-full items-center justify-center bg-radial from-gray-900 to-black p-4 overflow-hidden">
      {/* Dynamic Background Gradients */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-[40%] -left-[20%] h-[80%] w-[60%] rounded-full bg-amber-500/10 blur-[120px]" />
        <div className="absolute -bottom-[40%] -right-[20%] h-[80%] w-[60%] rounded-full bg-red-500/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md"
      >
        <Card className="border border-amber-500/20 bg-black/60 shadow-2xl backdrop-blur-xl">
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
                className="relative flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 text-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.2)]"
              >
                <AlertCircle className="h-10 w-10 animate-pulse" />
              </motion.div>
            </div>
            <CardTitle className="text-3xl font-extrabold tracking-tight text-white">
              Payment Canceled
            </CardTitle>
            <CardDescription className="text-gray-400 text-sm mt-1">
              Your transaction was canceled
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 text-center px-8">
            <p className="text-gray-300 text-base leading-relaxed">
              The checkout session was closed, and no payment was processed.
              Your credit balance remains unchanged, and no charges were made.
            </p>

            <div className="rounded-lg border border-gray-800 bg-gray-900/50 p-4 text-sm text-left text-gray-400 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-gray-300">Need help?</p>
                <p className="text-xs text-gray-500 mt-1">
                  If you faced issues during payment, please ensure your card
                  details are correct or try using another payment method.
                </p>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row gap-3 px-8 pb-8">
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className="w-full border-gray-800 hover:bg-gray-950 text-gray-300 hover:text-white"
            >
              <Home className="mr-2 h-4 w-4" />
              Dashboard
            </Button>
            {/* <Button
              onClick={() => navigate("/")}
              className="w-full bg-amber-500 hover:bg-amber-400 text-black font-semibold shadow-[0_0_20px_rgba(245,158,11,0.2)]"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button> */}
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
