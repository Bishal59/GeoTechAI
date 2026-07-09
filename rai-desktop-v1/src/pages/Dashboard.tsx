import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { adminApi, AdminUser, PaginationMeta } from "@/api/endpoints/adminApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Coins,
  Search,
  Loader2,
  Check,
  X,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";

export default function Dashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination State
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [creditAmount, setCreditAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers(1);
  }, []);

  const fetchUsers = async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getUsers(undefined, page);
      setUsers(res.data);
      if (res.meta) {
        setPagination(res.meta);
      }
      setCurrentPage(page);
    } catch (err: any) {
      console.error("Failed to fetch users:", err);
      setError(err?.message || "Failed to load users list.");
    } finally {
      setLoading(false);
    }
  };

  // Debounced Autocomplete Search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    const debounceHandler = setTimeout(async () => {
      try {
        const res = await adminApi.getUsers(searchQuery);
        setSearchResults(res.data);
      } catch (err) {
        console.error("Autocomplete search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(debounceHandler);
    };
  }, [searchQuery]);

  const handleCreditAction = async (action: "add" | "deduct") => {
    if (!selectedUser) {
      toast({
        title: "Validation Error",
        description: "Please select a user first.",
        type: "error",
      });
      return;
    }

    const amountNum = parseFloat(creditAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid positive amount.",
        type: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (action === "add") {
        await adminApi.addCredits(selectedUser.id, amountNum);
        toast({
          title: "Credits Added",
          description: `Successfully added ${amountNum} credits to ${selectedUser.email}.`,
          type: "success",
        });
      } else {
        await adminApi.deductCredits(selectedUser.id, amountNum);
        toast({
          title: "Credits Deducted",
          description: `Successfully deducted ${amountNum} credits from ${selectedUser.email}.`,
          type: "success",
        });
      }

      // Cleanup & Refresh on current page
      fetchUsers(currentPage);
      closeDialog();
    } catch (err: any) {
      console.error(`Failed to modify credits (${action}):`, err);
      toast({
        title: "Action Failed",
        description:
          err?.message || `Failed to ${action} credits. Please try again.`,
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedUser(null);
    setCreditAmount("");
  };

  return (
    <>
      <main className="flex-1 overflow-y-auto p-6 bg-zinc-950 text-white">
        <div className="container mx-auto space-y-6">
          {/* Top Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                User Management
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                Manage users, roles, active status, and distribute API usage
                credits.
              </p>
            </div>
            <Button
              onClick={() => setIsDialogOpen(true)}
              className="bg-blue-700 hover:bg-blue-800 text-white font-semibold flex items-center gap-2 px-4 shadow-lg cursor-pointer"
            >
              <Coins className="h-4 w-4" />
              <span>Modify User Credit</span>
            </Button>
          </div>

          {/* Error Indicator */}
          {error && (
            <div className="rounded-lg border border-red-900 bg-red-950/30 p-4 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Table Card */}
          <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur-md overflow-hidden shadow-xl">
            {loading ?
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                <p className="text-sm text-gray-400">
                  Loading user database...
                </p>
              </div>
            : users.length === 0 ?
              <div className="text-center py-20 text-gray-500">
                No users found in the system.
              </div>
            : <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-zinc-900/60 border-b border-zinc-800/60">
                      <TableRow className="hover:bg-transparent border-zinc-800/60">
                        <TableHead className="w-16 text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                          ID
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                          Full Name
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                          Company Name
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                          Email
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                          Role
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center py-3">
                          Active
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center py-3">
                          Admin
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-right py-3">
                          Credits
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center py-3">
                          Created At
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-right py-3">
                          Action
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow
                          key={u.id}
                          className="hover:bg-zinc-900/30 border-b border-zinc-800/40 last:border-0 transition-colors"
                        >
                          <TableCell className="font-mono text-xs text-zinc-500">
                            {u.id}
                          </TableCell>
                          <TableCell className="text-zinc-300 pr-6 py-3.5">
                            {u.full_name?.length ?
                              u.full_name
                            : <span className="text-zinc-600">-</span>}
                          </TableCell>
                          <TableCell className="text-zinc-300 pr-6 py-3.5">
                            {u.company_name !== null ?
                              u.company_name
                            : <span className="text-zinc-600">-</span>}
                          </TableCell>
                          <TableCell className="font-medium text-white py-3.5">
                            {u.email}
                          </TableCell>
                          <TableCell className="py-3.5">
                            <span className="inline-flex items-center rounded-md bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-400 ring-1 ring-inset ring-zinc-700/20">
                              {u.role || "user"}
                            </span>
                          </TableCell>
                          <TableCell className="text-center py-3.5">
                            {u.is_active ?
                              <span className="inline-flex items-center justify-center text-emerald-500 bg-emerald-500/10 h-6 w-6 rounded-full">
                                <Check className="h-4 w-4" />
                              </span>
                            : <span className="inline-flex items-center justify-center text-red-500 bg-red-500/10 h-6 w-6 rounded-full">
                                <X className="h-4 w-4" />
                              </span>
                            }
                          </TableCell>
                          <TableCell className="text-center py-3.5">
                            {u.is_admin ?
                              <span className="inline-flex items-center justify-center text-blue-500 bg-blue-500/10 h-6 w-6 rounded-full font-bold text-[10px]">
                                Yes
                              </span>
                            : <span className="text-zinc-600 text-sm">-</span>}
                          </TableCell>
                          <TableCell className="text-right font-bold text-blue-400 py-3.5">
                            {u.credits.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-center text-xs text-zinc-400 py-3.5">
                            {u.created_at ?
                              new Date(u.created_at).toLocaleDateString(
                                undefined,
                                {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                },
                              )
                            : "-"}
                          </TableCell>
                          <TableCell className="text-right py-3.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-md border border-zinc-800/30 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
                              onClick={() =>
                                navigate(`/admin/users/${u.id}/projects`, {
                                  state: {
                                    userEmail: u.email,
                                    userName: u.full_name,
                                    returnTo: "/dashboard",
                                    returnLabel: "Back to Dashboard",
                                  },
                                })
                              }
                            >
                              <Eye className="h-4 w-4" />
                              <span className="sr-only">
                                View user projects
                              </span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination Footer */}
                {pagination && pagination.last_page > 1 && (
                  <div className="flex items-center justify-between border-t border-zinc-800/60 px-6 py-4 bg-zinc-900/20">
                    <div className="text-xs text-zinc-400">
                      Showing page{" "}
                      <span className="text-white font-semibold">
                        {pagination.current_page}
                      </span>{" "}
                      of{" "}
                      <span className="text-white font-semibold">
                        {pagination.last_page}
                      </span>{" "}
                      (Total{" "}
                      <span className="text-white font-semibold">
                        {pagination.total}
                      </span>{" "}
                      users)
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fetchUsers(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="border-zinc-800/60 bg-zinc-900/20 hover:bg-zinc-900 text-zinc-300 hover:text-white disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Previous</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fetchUsers(currentPage + 1)}
                        disabled={currentPage === pagination.last_page}
                        className="border-zinc-800/60 bg-zinc-900/20 hover:bg-zinc-900 text-zinc-300 hover:text-white disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            }
          </div>
        </div>
      </main>

      {/* Credit Modification Dialog */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent className="sm:max-w-[450px] border-gray-800 bg-zinc-950 text-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Coins className="h-5 w-5 text-blue-400" />
              <span>Modify User Credit</span>
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Search for a user, specify an amount, and either add or deduct
              credit tokens.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 py-4">
            {/* Selected User Display OR Autocomplete Search Input */}
            {selectedUser ?
              <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-4 flex justify-between items-center relative overflow-hidden">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-blue-500 tracking-wider">
                    Selected Target
                  </span>
                  <p className="text-sm font-semibold text-white truncate max-w-[280px]">
                    {selectedUser.email}
                  </p>
                  <p className="text-xs text-gray-400">
                    ID:{" "}
                    <span className="text-white font-medium">
                      {selectedUser.id}
                    </span>{" "}
                    | Current Credits:{" "}
                    <span className="text-blue-400 font-bold">
                      {selectedUser.credits}
                    </span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-gray-400 hover:text-white hover:bg-zinc-800 rounded-full"
                  onClick={() => setSelectedUser(null)}
                  disabled={submitting}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            : <div className="grid gap-2 relative">
                <Label
                  htmlFor="userSearch"
                  className="text-sm font-semibold text-gray-300"
                >
                  Search User
                </Label>
                <div className="relative">
                  <Search className="absolute top-3 left-3 h-4 w-4 text-gray-500" />
                  <Input
                    id="userSearch"
                    type="text"
                    placeholder="Type email or username..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={submitting}
                    className="border-gray-800 bg-zinc-900 pl-10 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                    autoComplete="off"
                  />
                  {isSearching && (
                    <Loader2 className="absolute top-3 right-3 h-4 w-4 animate-spin text-blue-500" />
                  )}
                </div>

                {/* Autocomplete List Dropdown */}
                {searchResults.length > 0 && (
                  <div className="absolute top-[72px] left-0 right-0 z-50 rounded-lg border border-gray-800 bg-zinc-900 shadow-2xl max-h-[180px] overflow-y-auto custom-scrollbar divide-y divide-gray-800/55">
                    {searchResults.map((su) => (
                      <div
                        key={su.id}
                        className="flex flex-col px-4 py-2.5 hover:bg-zinc-800 cursor-pointer text-left transition-colors"
                        onClick={() => {
                          setSelectedUser(su);
                          setSearchQuery("");
                          setSearchResults([]);
                        }}
                      >
                        <span className="text-sm font-medium text-white">
                          {su.email}
                        </span>
                        <span className="text-[10px] text-gray-400 mt-0.5">
                          ID: {su.id} | Credits: {su.credits}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {searchQuery.trim() &&
                  !isSearching &&
                  searchResults.length === 0 && (
                    <div className="absolute top-[72px] left-0 right-0 z-50 rounded-lg border border-gray-800 bg-zinc-900 p-3 text-center text-xs text-gray-500 shadow-2xl">
                      No users found
                    </div>
                  )}
              </div>
            }

            {/* Credit Amount Input */}
            <div className="grid gap-2">
              <Label
                htmlFor="creditAmount"
                className="text-sm font-semibold text-gray-300"
              >
                Amount
              </Label>
              <Input
                id="creditAmount"
                type="number"
                placeholder="e.g. 100"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                disabled={submitting || !selectedUser}
                min="1"
                className="border-gray-800 bg-zinc-900 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <DialogFooter className="gap-3 sm:gap-0 border-t border-gray-800/60 pt-4 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeDialog}
              disabled={submitting}
              className="border-gray-800 hover:bg-zinc-900 text-white cursor-pointer"
            >
              Cancel
            </Button>
            <div className="flex gap-2 sm:ml-auto">
              <Button
                type="button"
                onClick={() => handleCreditAction("deduct")}
                disabled={submitting || !selectedUser || !creditAmount}
                variant="destructive"
                className="flex items-center gap-1.5 px-4 cursor-pointer font-semibold"
              >
                {submitting ?
                  <Loader2 className="h-4 w-4 animate-spin" />
                : <Minus className="h-4 w-4" />}
                <span>Deduct</span>
              </Button>
              <Button
                type="button"
                onClick={() => handleCreditAction("add")}
                disabled={submitting || !selectedUser || !creditAmount}
                className="bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 px-4 cursor-pointer font-semibold"
              >
                {submitting ?
                  <Loader2 className="h-4 w-4 animate-spin" />
                : <Plus className="h-4 w-4" />}
                <span>Add</span>
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
