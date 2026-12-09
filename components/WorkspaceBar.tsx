import { DEMO_PERSONAS } from "../data/seedData";
import { DemoPersona, FollowerRecord, IssueRecord, UserRole } from "../types/civic";

interface WorkspaceBarProps {
  activeRole: UserRole;
  activePersona: DemoPersona;
  onPersonaChange: (personaId: string) => void;
  issues: IssueRecord[];
  followers: FollowerRecord[];
}

export function WorkspaceBar({
  activeRole,
  activePersona,
  onPersonaChange,
  issues,
  followers,
}: WorkspaceBarProps) {
  const rolePersonas = DEMO_PERSONAS.filter((p) => p.role === activeRole);
  const followedCount = followers.filter(
    (f) => f.user_id === activePersona.id
  ).length;
  const assignedCount = issues.filter(
    (i) => i.assigned_to === activePersona.id
  ).length;

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-medium text-slate-700">
            Active {activeRole} Persona:
          </span>
          <select
            aria-label={`Select active ${activeRole} persona`}
            value={activePersona.id}
            onChange={(e) => onPersonaChange(e.target.value)}
            className="bg-white border border-slate-300 rounded-md px-2.5 py-1 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {rolePersonas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.department ? ` — ${p.department}` : ""} ({p.id})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
          <span>
            Following: <strong className="text-slate-900">{followedCount}</strong>
          </span>
          {activeRole === "Staff" && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span>
                Assigned to me:{" "}
                <strong className="text-slate-900">{assignedCount}</strong>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span>
            Total ledger records:{" "}
            <strong className="text-slate-900">{issues.length}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
