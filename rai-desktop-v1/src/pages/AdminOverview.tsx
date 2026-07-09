import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";

const adminCards = [
  {
    title: "Blog Manager",
    description: "Create, edit, and manage public blog content.",
    path: "/blog",
    icon: BookOpen,
  },
  {
    title: "Dashboard",
    description: "Manage users and adjust account credits.",
    path: "/dashboard",
    icon: BarChart3,
  },
  {
    title: "User Log",
    description: "Review user activity and audit history.",
    path: "/admin/user-log",
    icon: ClipboardList,
  },
];

export default function AdminOverview() {
  const navigate = useNavigate();

  return (
    <main className="flex-1 overflow-y-auto bg-zinc-950 p-4 text-white md:p-6">
      <div className="mx-auto flex w-full container flex-col gap-6">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex w-fit cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-400 transition-colors hover:bg-zinc-900 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </button>

        <div className="rounded-lg border border-zinc-800/70 bg-zinc-900/30 p-5 md:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Admin Overview
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Quick access to administrator tools.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {adminCards.map((card) => {
            const Icon = card.icon;

            return (
              <button
                key={card.path}
                type="button"
                onClick={() => navigate(card.path)}
                className="group flex min-h-52 cursor-pointer flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 p-5 text-left transition-colors hover:border-blue-500/60 hover:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                <div>
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-blue-400 transition-colors group-hover:bg-blue-500/10">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="text-lg font-semibold text-white">
                    {card.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">
                    {card.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-2 text-sm font-medium text-blue-400">
                  <span>Open</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
