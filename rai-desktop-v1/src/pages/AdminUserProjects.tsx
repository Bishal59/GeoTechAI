import { useEffect, useState } from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
} from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { adminApi } from "@/api/endpoints/adminApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { GeoTechProject } from "@/pages/GeoTechProjectList";

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ClientCell({ name, id }: { name: string; id: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-500/20 bg-blue-500/10 text-[11px] font-semibold text-blue-400">
        {getInitials(name)}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{name}</p>
        <p className="font-mono text-xs text-zinc-500">
          #PRJ-{String(id).padStart(3, "0")}
        </p>
      </div>
    </div>
  );
}

function DevTypeBadge({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-zinc-800/60 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-400">
      {type}
    </span>
  );
}

export default function AdminUserProjects() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as
    | {
        userEmail?: string;
        userName?: string | null;
        returnTo?: string;
        returnLabel?: string;
      }
    | undefined;

  const [data, setData] = useState<GeoTechProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  useEffect(() => {
    const fetchProjects = async () => {
      if (!userId) {
        setError("User ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const json = await adminApi.getUserProjects(userId);
        const projects =
          Array.isArray(json) ? json
          : Array.isArray(json?.projects) ? json.projects
          : Array.isArray(json?.data) ? json.data
          : [];

        setData(projects);
      } catch (err: any) {
        console.error("Failed to fetch user projects:", err);
        setError(err?.message || "Failed to fetch user projects.");
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [userId]);

  const columns: ColumnDef<GeoTechProject>[] = [
    {
      accessorKey: "ClientName",
      header: ({ column }) => (
        <button
          className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 transition-colors hover:text-white"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Client
          <ArrowUpDown className="h-3 w-3 text-zinc-500" />
        </button>
      ),
      cell: ({ row }) => (
        <ClientCell name={row.original.ClientName} id={row.original.ID} />
      ),
    },
    {
      accessorKey: "ProjectAddress",
      header: () => (
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Project address
        </span>
      ),
      cell: ({ row }) => (
        <span className="max-w-[200px] truncate text-sm text-zinc-400">
          {row.original.ProjectAddress}
        </span>
      ),
    },
    {
      accessorKey: "ProposedDevelopment",
      header: () => (
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Proposed Development
        </span>
      ),
      cell: ({ row }) => (
        <DevTypeBadge type={row.original.ProposedDevelopment} />
      ),
    },
    {
      id: "actions",
      header: () => (
        <span className="flex justify-end pr-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Action
        </span>
      ),
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-md border border-zinc-800/30 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
            onClick={() => navigate(`/geotech-report/${row.original.ID}`)}
          >
            <Eye className="h-4 w-4" />
            <span className="sr-only">View project</span>
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const totalRows = table.getFilteredRowModel().rows.length;
  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const pageCount = table.getPageCount();
  const startRow = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
  const endRow = Math.min((pageIndex + 1) * pageSize, totalRows);

  return (
    <main className="flex-1 overflow-hidden bg-zinc-950 text-white">
      <div className="flex h-full flex-col overflow-hidden">
        <div className="border-b border-zinc-900 bg-zinc-950 px-6 py-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              User Projects
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              {state?.userEmail || state?.userName || `User #${userId}`} ·{" "}
              {loading ?
                "Loading..."
              : `${data.length} total project${data.length !== 1 ? "s" : ""}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-zinc-900 bg-zinc-950/50 px-6 py-3">
          <div className="relative w-full max-w-[260px]">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <Input
              placeholder="Search by client name..."
              value={
                (table.getColumn("ClientName")?.getFilterValue() as string) ??
                ""
              }
              onChange={(e) =>
                table.getColumn("ClientName")?.setFilterValue(e.target.value)
              }
              className="h-8 border-zinc-800 bg-zinc-900/40 pl-8 text-sm text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {!loading && totalRows > 0 && (
            <span className="ml-auto text-xs text-zinc-400">
              Showing{" "}
              <span className="font-semibold text-white">{startRow}</span>-
              <span className="font-semibold text-white">{endRow}</span> of{" "}
              <span className="font-semibold text-white">{totalRows}</span>
            </span>
          )}
        </div>

        {error && (
          <div className="border-b border-red-900/60 bg-red-950/30 px-6 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-auto bg-zinc-950">
          <Table>
            <TableHeader className="sticky top-0 z-10 border-b border-zinc-800/60 bg-zinc-900/60 backdrop-blur-sm">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="border-zinc-800/60 hover:bg-transparent"
                >
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 px-4 text-[11px] font-bold uppercase tracking-wider text-zinc-400 first:pl-6 last:pr-6"
                    >
                      {header.isPlaceholder ? null : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>

            <TableBody>
              {loading ?
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow
                    key={i}
                    className="border-zinc-800/40 hover:bg-transparent"
                  >
                    {columns.map((_, j) => (
                      <TableCell
                        key={j}
                        className="px-4 py-3.5 first:pl-6 last:pr-6"
                      >
                        <div className="h-4 animate-pulse rounded bg-zinc-900" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : table.getRowModel().rows.length ?
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="group border-b border-zinc-800/40 transition-colors last:border-0 hover:bg-zinc-900/30"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className="px-4 py-3.5 text-zinc-300 first:pl-6 last:pr-6"
                        onClick={
                          cell.column.id === "actions" ?
                            (e) => e.stopPropagation()
                          : undefined
                        }
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-32 text-center text-sm text-zinc-500"
                  >
                    No projects found.
                  </TableCell>
                </TableRow>
              }
            </TableBody>
          </Table>
        </div>

        {!loading && pageCount > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-800/60 bg-zinc-950 px-6 py-4">
            <p className="text-xs text-zinc-400">
              Page{" "}
              <span className="font-semibold text-white">{pageIndex + 1}</span>{" "}
              of <span className="font-semibold text-white">{pageCount}</span>
            </p>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 border-zinc-800/60 bg-zinc-900/20 text-zinc-300 hover:bg-zinc-900 hover:text-white disabled:opacity-40"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="sr-only">Previous page</span>
              </Button>

              {Array.from({ length: pageCount }, (_, i) => i).map((i) => (
                <Button
                  key={i}
                  variant={pageIndex === i ? "default" : "ghost"}
                  size="icon"
                  className={cn(
                    "h-7 w-7 text-xs font-semibold",
                    pageIndex === i ?
                      "border-none bg-blue-700 text-white shadow-md hover:bg-blue-800"
                    : "text-zinc-400 hover:bg-zinc-900/60 hover:text-white",
                  )}
                  onClick={() => table.setPageIndex(i)}
                >
                  {i + 1}
                </Button>
              ))}

              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 border-zinc-800/60 bg-zinc-900/20 text-zinc-300 hover:bg-zinc-900 hover:text-white disabled:opacity-40"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="sr-only">Next page</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
