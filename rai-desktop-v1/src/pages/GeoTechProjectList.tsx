import { useEffect, useState } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  useReactTable,
  SortingState,
  ColumnFiltersState,
} from "@tanstack/react-table";

import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Menu,
  Eye,
  LayoutGrid,
  FileText,
  Map,
  ListTodo,
  Zap,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import FetchClient from "@/api/utils/FetchClient";
import { useNavigate } from "react-router-dom";
import GeoTechSidebar from "@/components/GeoTech/GeoTechSidebar";

export interface GeoTechProject {
  ID: number;
  RigUsed: string;
  ClientName: string;
  ProjectAddress: string;
  ProposedDevelopment: string;
  ComplianceStatus: boolean;
}

const apiClient = FetchClient.create();

const GEOTECH_STEPS = [
  {
    id: "project-info",
    label: "Project Info",
    icon: <LayoutGrid className="h-4 w-4" />,
  },
  {
    id: "proposed-dev",
    label: "Proposed Development",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    id: "field-work",
    label: "Field Work",
    icon: <Map className="h-4 w-4" />,
  },
  {
    id: "topics",
    label: "Topics Selection",
    icon: <ListTodo className="h-4 w-4" />,
  },
  {
    id: "review-generate",
    label: "Review & Generate",
    icon: <Zap className="h-4 w-4" />,
  },
];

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
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-[11px] font-semibold text-blue-400 border border-blue-500/20">
        {getInitials(name)}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{name}</p>
        <p className="text-xs text-zinc-500 font-mono">
          #PRJ-{String(id).padStart(3, "0")}
        </p>
      </div>
    </div>
  );
}

// function StatusBadge({ compliant }: { compliant: boolean }) {
//   return (
//     <span
//       className={cn(
//         "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
//         compliant
//           ? "bg-green-50 text-green-800 ring-1 ring-inset ring-green-200"
//           : "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
//       )}
//     >
//       <span
//         className={cn(
//           "h-1.5 w-1.5 rounded-full",
//           compliant ? "bg-green-600" : "bg-amber-500"
//         )}
//       />
//       {compliant ? "Compliant" : "Pending"}
//     </span>
//   );
// }

function DevTypeBadge({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-zinc-900 px-2 py-0.5 text-xs text-zinc-400 border border-zinc-800/60">
      {type}
    </span>
  );
}

type ComplianceFilter = "all" | "compliant" | "pending";

export default function GeoTechProjectList() {
  const [data, setData] = useState<GeoTechProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  useState<ComplianceFilter>("all");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await apiClient.get("/report/project");
        const json = await response.json();
        setData(json.projects || []);
      } catch (error) {
        console.error("Failed to fetch projects:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);


  const columns: ColumnDef<GeoTechProject>[] = [
    {
      accessorKey: "ClientName",
      header: ({ column }) => (
        <button
          className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 hover:text-white transition-colors"
          onClick={() =>
            column.toggleSorting(column.getIsSorted() === "asc")
          }
        >
          Client
          <ArrowUpDown className="h-3 w-3 text-zinc-500" />
        </button>
      ),
      cell: ({ row }) => (
        <ClientCell
          name={row.original.ClientName}
          id={row.original.ID}
        />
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
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex justify-end pr-2">
          Action
        </span>
      ),
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-white border border-zinc-800/30 transition-colors"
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
    data: data as GeoTechProject[],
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

  const startRow = pageIndex * pageSize + 1;
  const endRow = Math.min((pageIndex + 1) * pageSize, totalRows);


  return (
    <div className="flex h-full flex-1 overflow-hidden bg-background">
      {/* Sidebar */}
      <GeoTechSidebar
          items={GEOTECH_STEPS}
          activeStep=""
          onStepChange={() => navigate("/geotech-report")}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden bg-zinc-950 text-white">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-zinc-900 bg-zinc-950 px-6 py-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-white">
                GeoTech Projects
              </h1>
              <p className="text-xs text-zinc-400">
                {loading ? "Loading…" : `${data.length} total project${data.length !== 1 ? "s" : ""}`}
              </p>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-2 border-b border-zinc-900 bg-zinc-950/50 px-6 py-3">
          {/* Search */}
          <div className="relative w-full max-w-[260px]">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <Input
              placeholder="Search by client name…"
              value={
                (table
                  .getColumn("ClientName")
                  ?.getFilterValue() as string) ?? ""
              }
              onChange={(e) =>
                table
                  .getColumn("ClientName")
                  ?.setFilterValue(e.target.value)
              }
              className="h-8 pl-8 text-sm border-zinc-800 bg-zinc-900/40 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {/* Row count */}
          {!loading && totalRows > 0 && (
            <span className="ml-auto text-xs text-zinc-400">
              Showing <span className="font-semibold text-white">{startRow}</span>–<span className="font-semibold text-white">{endRow}</span> of <span className="font-semibold text-white">{totalRows}</span>
            </span>
          )}
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto bg-zinc-950">
          <Table>
            <TableHeader className="sticky top-0 z-10 border-b border-zinc-800/60 bg-zinc-900/60 backdrop-blur-sm">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent border-zinc-800/60">
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 px-4 first:pl-6 last:pr-6 text-[11px] font-bold uppercase tracking-wider text-zinc-400"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>

            <TableBody>
              {loading ? (
                // Loading skeleton
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent border-zinc-800/40">
                    {columns.map((_, j) => (
                      <TableCell key={j} className="px-4 first:pl-6 last:pr-6 py-3.5">
                        <div className="h-4 animate-pulse rounded bg-zinc-900" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="group border-b border-zinc-800/40 last:border-0 transition-colors hover:bg-zinc-900/30"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className="py-3.5 px-4 first:pl-6 last:pr-6 text-zinc-300"
                        onClick={
                          cell.column.id === "actions"
                            ? (e) => e.stopPropagation()
                            : undefined
                        }
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-32 text-center text-sm text-zinc-500"
                  >
                    No projects found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {!loading && pageCount > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-800/60 bg-zinc-950 px-6 py-4">
            <p className="text-xs text-zinc-400">
              Page <span className="font-semibold text-white">{pageIndex + 1}</span> of <span className="font-semibold text-white">{pageCount}</span>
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
                    pageIndex === i
                      ? "bg-blue-700 text-white hover:bg-blue-800 shadow-md border-none"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-900/60"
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
    </div>
  );
}