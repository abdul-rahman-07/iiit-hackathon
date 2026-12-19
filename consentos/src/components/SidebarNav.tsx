"use client";

import {
  Database,
  FileWarning,
  Globe,
  History,
  KeyRound,
  LayoutDashboard,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import { AppState, Lang, Role, VIEW_META, ViewId } from "./types";

interface NavItem {
  id: ViewId;
  icon: typeof LayoutDashboard;
  group: "workspace" | "governance" | "security";
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", icon: LayoutDashboard, group: "workspace" },
  { id: "shopping", icon: ShoppingBag, group: "workspace" },
  { id: "consent", icon: KeyRound, group: "governance" },
  { id: "audit", icon: History, group: "governance" },
  { id: "erasure", icon: Trash2, group: "governance" },
  { id: "lineage", icon: Database, group: "governance" },
  { id: "breach", icon: ShieldAlert, group: "security" },
  { id: "boundaries", icon: FileWarning, group: "security" },
];

const GROUP_LABELS: Record<NavItem["group"], string> = {
  workspace: "Workspace",
  governance: "Privacy Controls",
  security: "Security & Scope",
};

interface SidebarNavProps {
  open: boolean;
  onClose: () => void;
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  state: AppState | null;
  role: Role;
  onRoleChange: (r: Role) => void;
  lang: Lang;
  onToggleLang: () => void;
  maskPii: boolean;
  onToggleMask: () => void;
}

export function SidebarNav({
  open,
  onClose,
  activeView,
  onSelectView,
  state,
  role,
  onRoleChange,
  lang,
  onToggleLang,
  maskPii,
  onToggleMask,
}: SidebarNavProps) {
  const getCount = (id: ViewId): string | null => {
    if (!state) return null;
    if (id === "audit") return String(state.chainVerification.totalEntries);
    if (id === "erasure") return String(state.erasureHistory.length);
    if (id === "lineage") return String(state.stats.totalTombstones);
    if (id === "breach") return String(state.stats.totalIncidents);
    if (id === "shopping" && state.stats.totalBlockedAttempts > 0) {
      return String(state.stats.totalBlockedAttempts);
    }
    return null;
  };

  const groups: NavItem["group"][] = ["workspace", "governance", "security"];

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary Navigation"
        className={`fixed top-0 left-0 z-50 h-full w-64 bg-slate-950 border-r border-slate-800 flex flex-col transition-transform duration-200 ease-out lg:static lg:z-auto lg:h-auto lg:min-h-[calc(100vh-56px)] lg:shrink-0 ${
          open
            ? "translate-x-0"
            : "-translate-x-full lg:hidden"
        }`}
      >
        {/* Mobile Drawer Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800 lg:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span className="font-semibold text-white tracking-tight">
              ConsentOS
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {groups.map((group) => {
            const items = NAV_ITEMS.filter((item) => item.group === group);
            return (
              <div key={group} className="space-y-1">
                <div className="px-3 pb-1 text-[11px] font-medium text-slate-500">
                  {GROUP_LABELS[group]}
                </div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const meta = VIEW_META[item.id];
                  const isActive = activeView === item.id;
                  const count = getCount(item.id);
                  const isAlert =
                    (item.id === "audit" && state && !state.chainVerification.valid) ||
                    (item.id === "breach" && Boolean(state?.security.db_locked));

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectView(item.id);
                        if (typeof window !== "undefined" && window.innerWidth < 1024) {
                          onClose();
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        isActive
                          ? "bg-slate-800/90 text-white font-semibold"
                          : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isAlert
                              ? "text-rose-400"
                              : isActive
                              ? "text-emerald-400"
                              : "text-slate-500"
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">
                          {meta.shortLabel}
                        </span>
                      </span>
                      {count !== null && (
                        <span
                          className={`text-xs font-mono tabular-nums shrink-0 ${
                            isAlert
                              ? "text-rose-400"
                              : isActive
                              ? "text-slate-300"
                              : "text-slate-500"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Controls Footer */}
        <div className="p-3 border-t border-slate-800 space-y-3">
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-medium text-slate-500">
              Active Role
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
              {(["user", "developer", "regulator"] as Role[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRoleChange(r)}
                  className={`py-1.5 rounded-md text-[11px] font-medium capitalize transition-colors whitespace-nowrap ${
                    role === r
                      ? r === "regulator"
                        ? "bg-amber-500 text-slate-950 font-semibold"
                        : r === "developer"
                        ? "bg-sky-500 text-slate-950 font-semibold"
                        : "bg-emerald-500 text-slate-950 font-semibold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {r === "developer" ? "Dev" : r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              {lang === "en" ? "EN / KN" : "KN / EN"}
            </button>
            <button
              type="button"
              onClick={onToggleMask}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap"
            >
              {maskPii ? (
                <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
              {maskPii ? "Unmask" : "Mask"}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
