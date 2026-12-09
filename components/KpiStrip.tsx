import { FollowerRecord, IssueRecord } from "../types/civic";

interface KpiStripProps {
  issues: IssueRecord[];
  followers: FollowerRecord[];
}

export function KpiStrip({ issues, followers }: KpiStripProps) {
  const openCount = issues.filter((i) => i.status === "Open").length;
  const inProgressCount = issues.filter(
    (i) => i.status === "In Progress"
  ).length;
  const resolvedCount = issues.filter((i) => i.status === "Resolved").length;
  const totalFollowers = followers.length;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="border border-slate-200 rounded-lg bg-white p-4">
        <span className="text-xs font-semibold text-amber-700">Open</span>
        <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
          {openCount}
        </p>
      </div>
      <div className="border border-slate-200 rounded-lg bg-white p-4">
        <span className="text-xs font-semibold text-blue-700">In Progress</span>
        <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
          {inProgressCount}
        </p>
      </div>
      <div className="border border-slate-200 rounded-lg bg-white p-4">
        <span className="text-xs font-semibold text-emerald-700">Resolved</span>
        <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
          {resolvedCount}
        </p>
      </div>
      <div className="border border-slate-200 rounded-lg bg-white p-4">
        <span className="text-xs font-semibold text-slate-600">
          Total Followers
        </span>
        <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
          {totalFollowers}
        </p>
      </div>
    </div>
  );
}
