import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useCredit } from "@/context/CreditContext";
import { useToast } from "@/hooks/use-toast";
import { authApi } from "@/api/endpoints/authApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  CreditCard,
  LogOut,
  Building,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

export default function Navbar() {
  const { logout, user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { openPaymentDialog } = useCredit();
  const { toast } = useToast();

  // password visibility toggles
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Change Password Dialog States
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState("");

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordError("");

    if (!currentPassword.trim()) {
      setChangePasswordError("Current password is required.");
      return;
    }
    if (!newPassword.trim()) {
      setChangePasswordError("New password is required.");
      return;
    }
    if (newPassword.length < 6) {
      setChangePasswordError(
        "New password must be at least 6 characters long.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });

      toast({
        title: "Success",
        description: "Password changed successfully. Logging out...",
        type: "success",
      });

      // Clear fields and close dialog
      setCurrentPassword("");
      setNewPassword("");
      setIsChangePasswordOpen(false);

      // Perform logout and redirect after a short delay so user sees success toast
      setTimeout(() => {
        handleLogout();
      }, 1500);
    } catch (err: any) {
      console.error("Change password error:", err);
      const message =
        err.message ||
        "Failed to change password. Please check your credentials.";
      setChangePasswordError(message);
      toast({
        title: "Error",
        description: message,
        type: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to extract user initials
  const getInitials = (name?: string, email?: string) => {
    if (name) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return parts[0][0].toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return "U";
  };

  const initials = getInitials(user?.full_name, user?.email);

  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-gray-800 bg-background px-4 py-4 md:px-6 h-16 w-full z-40">
      <div className="flex flex-1 items-center gap-4">
        {/* Branding */}
        <div
          className="flex items-center space-x-3 pr-6 cursor-pointer hover:opacity-90 transition-opacity"
          onClick={() => navigate("/")}
        >
          <img
            src="/app/logo.png"
            alt="Geotech AI Logo"
            className="h-40 w-40 object-contain"
          />
        </div>

        {/* Global search input (Visual placeholder) */}
        <div className="relative w-full max-w-md hidden md:block">
          <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search projects or reports..."
            className="w-full border-gray-800 bg-zinc-900/40 pl-9 text-white focus:border-gray-700"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Payment Credits trigger */}
        <Button
          variant="outline"
          className="flex cursor-pointer items-center gap-2 border-gray-800 hover:bg-zinc-900 hover:text-white text-foreground"
          onClick={openPaymentDialog}
        >
          <CreditCard className="h-4 w-4" />
          <span className="hidden sm:inline">{user?.credits ?? 0} Credits</span>
        </Button>
        {/* Modern Profile Menu Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-9 w-9 rounded-full flex items-center justify-center bg-gradient-to-tr from-primary to-blue-600 text-white font-bold text-sm shadow-md cursor-pointer hover:scale-105 active:scale-95 transition-all outline-none focus:ring-2 focus:ring-primary/20">
              {initials}
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-56 border-gray-800 bg-zinc-950 text-white shadow-2xl p-1.5"
            align="end"
            sideOffset={8}
          >
            <DropdownMenuLabel className="px-2.5 py-2">
              <p className="text-sm font-semibold text-white truncate capitalize">
                {user?.full_name || "Geotech AI User"}
              </p>
              <p className="text-xs text-muted-foreground truncate mt-0.5 font-medium">
                {user?.email}
              </p>
            </DropdownMenuLabel>

            <DropdownMenuSeparator className="bg-gray-800/60 my-1" />

            {isAdmin && (
              <>
                <DropdownMenuItem
                  className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-gray-300 hover:text-white focus:bg-zinc-900 focus:text-white rounded-md cursor-pointer transition-colors"
                  onClick={() => navigate("/admin")}
                >
                  <ShieldCheck className="h-4 w-4 text-gray-400" />
                  <span>Admin Page</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-gray-800/60 my-1" />
              </>
            )}

            <DropdownMenuItem
              className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-gray-300 hover:text-white focus:bg-zinc-900 focus:text-white rounded-md cursor-pointer transition-colors"
              onClick={() => navigate("/report-settings")}
            >
              <Building className="h-4 w-4 text-gray-400" />
              <span>Report Settings</span>
            </DropdownMenuItem>

            {/* <DropdownMenuItem
              className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-gray-300 hover:text-white focus:bg-zinc-900 focus:text-white rounded-md cursor-pointer transition-colors"
              onClick={() => navigate("/")}
            >
              <Settings className="h-4 w-4 text-gray-400" />
              <span>All Tools</span>
            </DropdownMenuItem> */}

            <DropdownMenuItem
              className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-gray-300 hover:text-white focus:bg-zinc-900 focus:text-white rounded-md cursor-pointer transition-colors"
              onClick={() => setIsChangePasswordOpen(true)}
            >
              <KeyRound className="h-4 w-4 text-gray-400" />
              <span>Change Password</span>
            </DropdownMenuItem>

            <DropdownMenuSeparator className="bg-gray-800/60 my-1" />

            <DropdownMenuItem
              className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-red-500 hover:text-red-400 focus:bg-red-950/20 focus:text-red-400 rounded-md cursor-pointer transition-colors"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 text-red-500" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Change Password Dialog */}
      <Dialog
        open={isChangePasswordOpen}
        onOpenChange={setIsChangePasswordOpen}
      >
        <DialogContent
          className="rounded-xl border border-gray-800 bg-zinc-950 text-white shadow-2xl sm:max-w-[450px]"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <form onSubmit={handleChangePassword}>
            <DialogHeader className="space-y-1.5 pb-4">
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Change Password
              </DialogTitle>
              <DialogDescription className="text-gray-400">
                Update your account password. You will be logged out upon
                completion.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {changePasswordError && (
                <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive font-medium">
                  {changePasswordError}
                </div>
              )}

              <div className="space-y-2">
                <Label
                  htmlFor="current_password"
                  className="text-sm font-semibold text-gray-300"
                >
                  Current Password <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="current_password"
                    type={showCurrentPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-primary focus:ring-1 focus:ring-primary pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 focus:outline-none"
                  >
                    {showCurrentPassword ?
                      <EyeOff className="h-4 w-4" />
                    : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="new_password"
                  className="text-sm font-semibold text-gray-300"
                >
                  New Password <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="new_password"
                    type={showNewPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-primary focus:ring-1 focus:ring-primary pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 focus:outline-none"
                  >
                    {showNewPassword ?
                      <EyeOff className="h-4 w-4" />
                    : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-3 sm:gap-0 border-t border-gray-800/60 pt-4 mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCurrentPassword("");
                  setNewPassword("");
                  setChangePasswordError("");
                  setIsChangePasswordOpen(false);
                }}
                className="border-gray-800 hover:bg-zinc-900 hover:text-white"
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary/95 text-white font-semibold shadow-lg min-w-[120px]"
              >
                {isSubmitting ?
                  <>
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                    Updating...
                  </>
                : "Change Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </header>
  );
}
