import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import FetchClient from "@/api/utils/FetchClient";
import { isTauri } from "@/utils/env";
import { Coins, Sparkles, ArrowRight, Lock } from "lucide-react";

interface CreditContextType {
  openPaymentDialog: () => void;
  openExhaustedDialog: () => void;
  closeDialog: () => void;
}

const CreditContext = createContext<CreditContextType | undefined>(undefined);

export function CreditProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"exhausted" | "add-credits">("exhausted");
  const [creditAmount, setCreditAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleInsufficientCredits = () => {
      // Prevent opening multiple dialogs/re-setting state if already open
      setIsOpen(true);
      setView("exhausted");
    };

    window.addEventListener("insufficient-credits", handleInsufficientCredits);
    return () => {
      window.removeEventListener(
        "insufficient-credits",
        handleInsufficientCredits,
      );
    };
  }, []);

  const openPaymentDialog = () => {
    setError(null);
    setCreditAmount("");
    setView("add-credits");
    setIsOpen(true);
  };

  const openExhaustedDialog = () => {
    setView("exhausted");
    setIsOpen(true);
  };

  const closeDialog = () => {
    if (!loading) {
      setIsOpen(false);
      setCreditAmount("");
      setError(null);
    }
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(creditAmount);
    if (isNaN(amount) || amount <= 0) {
      setError("Please enter a valid credit amount.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const apiClient = FetchClient.create();
      const response = await apiClient.post(
        "/payments/create-checkout",
        JSON.stringify({ credit_amount: amount }),
        { "Content-Type": "application/json" },
      );
      const data = await response.json();
      const checkoutUrl = data?.checkout_url || data?.url;
      if (data && checkoutUrl) {
        if (isTauri()) {
          try {
            const { openUrl } = await import("@tauri-apps/plugin-opener");
            await openUrl(checkoutUrl);
          } catch (tauriError) {
            console.error(
              "Failed to open URL using Tauri opener, falling back to window.open",
              tauriError,
            );
            window.open(checkoutUrl, "_blank");
          }
        } else {
          window.open(checkoutUrl, "_blank");
        }
        setIsOpen(false);
        setCreditAmount("");
      } else {
        throw new Error("Invalid response from payment server.");
      }
    } catch (err: any) {
      console.error("Payment error:", err);
      setError(err?.message || "Failed to initiate payment checkout.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CreditContext.Provider
      value={{ openPaymentDialog, openExhaustedDialog, closeDialog }}
    >
      {children}

      <Dialog open={isOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-[400px] border-border bg-background text-foreground shadow-2xl rounded-2xl p-6">
          {view === "exhausted" ?
            <div className="flex flex-col items-center justify-center text-center p-1">
              {/* Glowing Icon Container */}
              <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.15)]">
                <Coins className="h-8 w-8 animate-pulse" />
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-background">
                  0
                </span>
              </div>

              <DialogHeader className="space-y-2">
                <DialogTitle className="text-2xl font-bold tracking-tight text-foreground flex items-center justify-center gap-2">
                  Balance Exhausted
                </DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm max-w-xs">
                  You've run out of analysis credits. Purchase additional
                  credits to unlock our AI-powered geotechnical document
                  processing and instant report generation tools.
                </DialogDescription>
              </DialogHeader>

              {/* Feature Highlights Grid */}
              <div className="w-full my-6 p-4 rounded-xl border border-border bg-muted/30 backdrop-blur-md space-y-3">
                <div className="flex items-center gap-3 text-left">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Advanced AI Geotech Review
                    </p>
                    <p className="text-[10px] text-muted-foreground font-medium">
                      Automated observations narrative & compliance checks
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-left">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                    <Lock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Full Document Analysis
                    </p>
                    <p className="text-[10px] text-muted-foreground font-medium">
                      Borehole logs, lab data, and template processing
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex w-full flex-col gap-2 mt-1">
                <Button
                  type="button"
                  className="w-full bg-primary hover:bg-primary/90 text-gray-300 cursor-pointer font-semibold py-5 transition-all shadow-md flex items-center justify-center gap-1.5"
                  onClick={() => setView("add-credits")}
                >
                  <span>Buy Credits</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full hover:bg-accent/40 text-muted-foreground hover:text-foreground py-5"
                  onClick={closeDialog}
                >
                  Cancel
                </Button>
              </div>
            </div>
          : <form onSubmit={handleCreateCheckout} className="p-1">
              <div className="flex flex-col items-center justify-center text-center">
                <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(245,158,11,0.05)]">
                  <Coins className="h-8 w-8" />
                </div>

                <DialogHeader className="space-y-2 w-full">
                  <DialogTitle className="text-2xl font-bold tracking-tight text-foreground flex items-center justify-center gap-2">
                    Add Credits
                  </DialogTitle>
                  <DialogDescription className="text-muted-foreground text-sm max-w-xs">
                    Enter the amount of credits you wish to add to your account
                    to resume your work.
                  </DialogDescription>
                </DialogHeader>

                <div className="w-full my-6 text-left space-y-2">
                  <label
                    htmlFor="globalCreditAmount"
                    className="text-xs font-bold uppercase text-muted-foreground tracking-wider"
                  >
                    Credit Amount
                  </label>
                  <Input
                    id="globalCreditAmount"
                    type="number"
                    placeholder="Enter amount (e.g. 50)"
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    disabled={loading}
                    min="1"
                    step="any"
                    className="border-border bg-muted/20 focus-visible:ring-primary focus-visible:border-primary text-foreground text-center text-lg py-6 font-semibold"
                    required
                    autoFocus
                  />
                  {error && (
                    <p className="text-xs text-red-500 mt-1 text-center font-medium">
                      {error}
                    </p>
                  )}
                </div>

                <div className="flex w-full flex-col gap-2">
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-primary hover:bg-primary/90 text-gray-300 cursor-pointer font-semibold py-5 transition-all shadow-md flex items-center justify-center gap-1.5"
                  >
                    {loading ? "Processing..." : "Add Credits"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full hover:bg-accent/40 text-muted-foreground hover:text-foreground py-5"
                    onClick={closeDialog}
                    disabled={loading}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </form>
          }
        </DialogContent>
      </Dialog>
    </CreditContext.Provider>
  );
}

export function useCredit() {
  const context = useContext(CreditContext);
  if (context === undefined) {
    throw new Error("useCredit must be used within a CreditProvider");
  }
  return context;
}
