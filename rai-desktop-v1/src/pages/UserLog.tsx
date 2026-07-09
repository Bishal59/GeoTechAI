import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApi, AdminUser, PaginationMeta } from "@/api/endpoints/adminApi";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Eye, Loader2, ChevronLeft, ChevronRight } from "lucide-react";

export default function UserLog() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination State
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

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

  const handleView = (user: AdminUser) => {
    navigate(`/admin/users/${user.id}/projects`, {
      state: {
        userEmail: user.email,
        userName: user.full_name,
        returnTo: "/admin/user-log",
        returnLabel: "Back to User Logs",
      },
    });
  };

  return (
    <main className="flex-1 overflow-y-auto p-6 bg-zinc-950 text-white">
      <div className="container mx-auto space-y-6">
        {/* Top Toolbar */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Logs</h1>
          <p className="text-sm text-gray-400 mt-1">
            View users, roles, and active status across the system.
          </p>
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
              <p className="text-sm text-gray-400">Loading user database...</p>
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
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                        Full Name
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                        Company Name
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 py-3">
                        Email
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center py-3">
                        Projects
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center py-3 w-16">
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
                        <TableCell className="text-center text-zinc-300 py-3.5">
                          {u.project_ids?.length ?? 0}
                        </TableCell>
                        <TableCell className="text-center py-3.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleView(u)}
                            className="text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-full cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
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
  );
}
