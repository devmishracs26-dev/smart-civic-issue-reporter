import { RotateCcw } from "lucide-react";
import { PageKey, UserRole } from "../types/civic";

interface TopNavProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: { key: PageKey; label: string }[] = [
  { key: "browse", label: "Browse Issues" },
  { key: "report", label: "Report Issue" },
  { key: "details", label: "Issue Details" },
  { key: "staff", label: "Staff Dashboard" },
];

export function TopNav({
  activePage,
  onNavigate,
  activeRole,
  onRoleChange,
  onResetDemo,
}: TopNavProps) {
  return (
    <header className="bg-slate-900 text-white border-b border-slate-800">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-4 lg:gap-8 min-h-16 py-2.5">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => onNavigate("browse")}
            className="text-left font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 hover:text-blue-300 transition-colors cursor-pointer"
          >
            Smart Civic Issue Reporter
          </button>

          {/* Zone 2: 4 Top Nav Pages */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? "border-blue-400 text-white"
                      : "border-transparent text-slate-300 hover:text-white hover:border-slate-600"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Role Switcher & Reset Demo Data */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Active role switcher"
              className="inline-flex items-center p-0.5 bg-slate-800 border border-slate-700 rounded-md shrink-0"
            >
              {(["Resident", "Staff"] as UserRole[]).map((role) => {
                const selected = activeRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onRoleChange(role)}
                    aria-pressed={selected}
                    className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
