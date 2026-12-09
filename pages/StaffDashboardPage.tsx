import React, { useEffect, useMemo, useState } from "react";
import { Check, ClipboardCopy, Search, ShieldAlert } from "lucide-react";
import { KpiStrip } from "../components/KpiStrip";
import { getPersonaName, StatusIndicator } from "../components/StatusIndicator";
import { DEMO_PERSONAS, ISSUE_STATUSES, SEED_DATA } from "../data/seedData";
import { STORAGE_KEYS } from "../store/civicStore";
import {
  DemoPersona,
  FollowerRecord,
  IssueRecord,
  IssueStatus,
  PhotoRecord,
  UpdateRecord,
  UserRole,
} from "../types/civic";
import { findDuplicateOpenIssues } from "../utils/duplicateMatcher";

interface StaffDashboardPageProps {
  issues: IssueRecord[];
  photos: PhotoRecord[];
  updates: UpdateRecord[];
  followers: FollowerRecord[];
  activeRole: UserRole;
  activePersona: DemoPersona;
  onSwitchToStaff: () => void;
  onOpenDetails: (issueId: string) => void;
  onStaffUpdate: (params: {
    issueId: string;
    assigned_to: string;
    status: IssueStatus;
    note: string;
  }) => void;
}

export function StaffDashboardPage({
  issues,
  photos,
  updates,
  followers,
  activeRole,
  activePersona,
  onSwitchToStaff,
  onOpenDetails,
  onStaffUpdate,
}: StaffDashboardPageProps) {
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "All">("All");
  const [assignmentFilter, setAssignmentFilter] = useState<
    "all" | "unassigned" | "mine"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIssueId, setSelectedIssueId] = useState<string>(
    issues[0]?.id ?? ""
  );
  const [editAssignee, setEditAssignee] = useState<string>(
    issues[0]?.assigned_to ?? ""
  );
  const [editStatus, setEditStatus] = useState<IssueStatus>(
    issues[0]?.status ?? "Open"
  );
  const [editNote, setEditNote] = useState<string>("");
  const [editError, setEditError] = useState<string>("");
  const [editSaved, setEditSaved] = useState<boolean>(false);

  const [testSummaryMd, setTestSummaryMd] = useState<string>("");
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const isMutationDisabled = activeRole !== "Staff";

  const staffPersonas = useMemo(
    () => DEMO_PERSONAS.filter((p) => p.role === "Staff"),
    []
  );

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? issues[0] ?? null,
    [issues, selectedIssueId]
  );

  useEffect(() => {
    if (selectedIssue) {
      setEditAssignee(selectedIssue.assigned_to);
      setEditStatus(selectedIssue.status);
      setEditError("");
    }
  }, [selectedIssue?.id, selectedIssue?.assigned_to, selectedIssue?.status]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (statusFilter !== "All" && issue.status !== statusFilter) {
        return false;
      }
      if (assignmentFilter === "unassigned" && issue.assigned_to !== "") {
        return false;
      }
      if (
        assignmentFilter === "mine" &&
        issue.assigned_to !== activePersona.id
      ) {
        return false;
      }
      if (q) {
        const text =
          `${issue.id} ${issue.category} ${issue.landmark} ${issue.description}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [issues, statusFilter, assignmentFilter, searchQuery, activePersona.id]);

  const selectIssueForTriage = (issue: IssueRecord) => {
    setSelectedIssueId(issue.id);
    setEditAssignee(issue.assigned_to);
    setEditStatus(issue.status);
    setEditNote("");
    setEditError("");
    setEditSaved(false);
  };

  const handleSaveTriage = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError("");
    setEditSaved(false);

    if (isMutationDisabled) {
      setEditError(
        "Mutation controls are disabled because the active role is Resident."
      );
      return;
    }

    if (!selectedIssue) return;

    const trimmedNote = editNote.trim();
    if (!trimmedNote) {
      setEditError(
        "A trimmed non-empty note is required for every status change or triage update. Whitespace-only notes are rejected."
      );
      return;
    }

    onStaffUpdate({
      issueId: selectedIssue.id,
      assigned_to: editAssignee,
      status: editStatus,
      note: trimmedNote,
    });
    setEditNote("");
    setEditSaved(true);
  };

  const buildLiveTestSummary = (): string => {
    const seedIds = new Set(SEED_DATA.issues.map((i) => i.id));
    const userCreatedIssues = issues.filter((i) => !seedIds.has(i.id));
    const newReportInvariantOk = userCreatedIssues.every(
      (i) => i.status === "Open" || updates.some((u) => u.issue_id === i.id)
    );

    const openIssues = issues.filter((i) => i.status === "Open");
    const dupProbe =
      openIssues.length > 0
        ? findDuplicateOpenIssues({
            issues,
            category: openIssues[0].category,
            landmark: openIssues[0].landmark,
            latitude: openIssues[0].latitude,
            longitude: openIssues[0].longitude,
          })
        : [];

    const uniqueFollowerKeys = new Set(
      followers.map((f) => `${f.issue_id}::${f.user_id}`)
    );
    const followIdempotentOk = uniqueFollowerKeys.size === followers.length;

    const assignedIssues = issues.filter((i) => i.assigned_to !== "");
    const validUpdates = updates.filter(
      (u) =>
        u.note.trim().length > 0 &&
        Boolean(u.staff_id) &&
        !Number.isNaN(Date.parse(u.created_at))
    );

    const hasSeedFlag =
      localStorage.getItem(STORAGE_KEYS.SEEDED_VERSION) === "true";
    const storedIssuesCount = (() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.ISSUES);
        return raw ? JSON.parse(raw).length : 0;
      } catch {
        return 0;
      }
    })();
    const hasNoFakepath = photos.every(
      (p) => !/fakepath/i.test(p.path) && !/^[a-zA-Z]:\\/.test(p.path)
    );

    return [
      "### Smart Civic Issue Reporter — Live Verification Summary",
      "",
      `- **Generated At**: ${new Date().toISOString()}`,
      `- **Active Role / Persona**: ${activeRole} (${activePersona.name} / \`${activePersona.id}\`)`,
      "",
      "| Check | Status | Live Evidence |",
      "| :--- | :--- | :--- |",
      `| Create Report | ${
        userCreatedIssues.length > 0 && newReportInvariantOk
          ? "PASS (User Created)"
          : "READY (Seeded Only)"
      } | ${issues.length} total issues (${userCreatedIssues.length} newly created; ${photos.length} photos; fakepath-free=${hasNoFakepath}) |`,
      `| Duplicate Match | ${
        dupProbe.length > 0 ? "PASS" : "INFO (No Open Issues)"
      } | Probe on \`${openIssues[0]?.id ?? "N/A"}\` returned ${
        dupProbe.length
      } Open match(es) (top score: ${dupProbe[0]?.score ?? 0}%) |`,
      `| Follow Toggle | ${
        followIdempotentOk ? "PASS" : "FAIL"
      } | ${followers.length} total follower records, ${
        uniqueFollowerKeys.size
      } unique \`(issue_id, user_id)\` pairs |`,
      `| Staff Assign | ${
        assignedIssues.length > 0 ? "PASS" : "PENDING"
      } | ${assignedIssues.length}/${issues.length} issues have \`assigned_to\` set |`,
      `| Status Update + Note | ${
        updates.length > 0 && validUpdates.length === updates.length
          ? "PASS"
          : "FAIL"
      } | ${validUpdates.length}/${
        updates.length
      } update records have trimmed non-empty notes & ISO timestamps |`,
      `| Storage Persistence | ${
        hasSeedFlag && storedIssuesCount === issues.length ? "PASS" : "FAIL"
      } | \`${STORAGE_KEYS.SEEDED_VERSION}\`=${String(
        hasSeedFlag
      )}; \`${STORAGE_KEYS.ISSUES}\`=${storedIssuesCount} records |`,
    ].join("\n");
  };

  const handleCopyTestSummary = async () => {
    const md = buildLiveTestSummary();
    setTestSummaryMd(md);
    setCopiedSummary(false);

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(md);
      }
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Staff Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Operational queue for assigning municipal crews, advancing resolution states, and recording mandatory audit notes.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyTestSummary}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedSummary ? (
            <Check
              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ClipboardCopy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{copiedSummary ? "Copied Summary!" : "Copy Test Summary"}</span>
        </button>
      </div>

      {/* Role Enforcement Notice (never hides the page; disables mutation controls) */}
      {isMutationDisabled && (
        <div
          role="note"
          className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg"
        >
          <div className="flex items-start sm:items-center gap-2.5 text-sm text-amber-950">
            <ShieldAlert
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <span>
              <strong>Mutation controls disabled:</strong> Active role is{" "}
              <strong>Resident</strong>. Residents can create issues and follow/unfollow, while only{" "}
              <strong>Staff</strong> can assign{" "}
              <code className="font-mono text-xs">assigned_to</code> or change{" "}
              <code className="font-mono text-xs">status</code>.
            </span>
          </div>
          <button
            type="button"
            onClick={onSwitchToStaff}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to Staff Mode
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <KpiStrip issues={issues} followers={followers} />

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-xs min-w-[200px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter queue..."
              aria-label="Filter staff queue"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={assignmentFilter}
            onChange={(e) =>
              setAssignmentFilter(
                e.target.value as "all" | "unassigned" | "mine"
              )
            }
            aria-label="Filter by assignment"
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All Assignments</option>
            <option value="unassigned">Unassigned Only</option>
            {activeRole === "Staff" && (
              <option value="mine">Assigned to {activePersona.name}</option>
            )}
          </select>
        </div>

        <div
          role="group"
          aria-label="Queue status filter"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md"
        >
          {(["All", ...ISSUE_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Triage Queue Table + Always-Visible Triage Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 border border-slate-200 rounded-lg bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">ID</th>
                <th className="py-3 px-4">Category & Landmark</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Assigned Staff</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Updates
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Followers
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-xs text-slate-500"
                  >
                    No issues match the selected queue filters.
                  </td>
                </tr>
              ) : (
                filteredIssues.map((issue) => {
                  const updateCount = updates.filter(
                    (u) => u.issue_id === issue.id
                  ).length;
                  const followerCount = followers.filter(
                    (f) => f.issue_id === issue.id
                  ).length;
                  const isSelected = selectedIssue?.id === issue.id;

                  return (
                    <tr
                      key={issue.id}
                      className={`transition-colors ${
                        isSelected ? "bg-blue-50/40" : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {issue.id}
                      </td>
                      <td className="py-3 px-4 min-w-[210px]">
                        <div className="font-medium text-slate-900">
                          {issue.landmark}
                        </div>
                        <div className="text-xs text-slate-500">
                          {issue.category}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusIndicator status={issue.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {getPersonaName(issue.assigned_to)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {updateCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {followerCount}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isMutationDisabled}
                            title={
                              isMutationDisabled
                                ? "Disabled in Resident mode"
                                : `Triage ${issue.id}`
                            }
                            onClick={() => selectIssueForTriage(issue)}
                            className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed cursor-pointer"
                          >
                            Triage
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDetails(issue.id)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Right Triage Controls (visibly disabled when Resident) */}
        <div className="lg:col-span-4 border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              {selectedIssue
                ? `Triage ${selectedIssue.id}`
                : "Select an Issue"}
            </h2>
            {selectedIssue && (
              <p className="mt-0.5 text-xs text-slate-500 truncate">
                {selectedIssue.landmark} · {selectedIssue.category}
              </p>
            )}
          </div>

          {!selectedIssue ? (
            <div className="p-5 text-xs text-slate-500">
              No issue selected.
            </div>
          ) : (
            <form onSubmit={handleSaveTriage} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="queue-assignee"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Assign Staff (assigned_to)
                </label>
                <select
                  id="queue-assignee"
                  value={editAssignee}
                  disabled={isMutationDisabled}
                  onChange={(e) => setEditAssignee(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                  <option value="">Unassigned</option>
                  {staffPersonas.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="queue-status"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Status
                </label>
                <select
                  id="queue-status"
                  value={editStatus}
                  disabled={isMutationDisabled}
                  onChange={(e) =>
                    setEditStatus(e.target.value as IssueStatus)
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                  {ISSUE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="queue-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Required Status Note{" "}
                  {!isMutationDisabled && `(as ${activePersona.name})`}
                </label>
                <textarea
                  id="queue-note"
                  rows={3}
                  value={editNote}
                  disabled={isMutationDisabled}
                  onChange={(e) => {
                    setEditNote(e.target.value);
                    if (editError) setEditError("");
                  }}
                  placeholder="Required: enter non-empty note describing assignment or status change..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </div>

              {editError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {editError}
                </p>
              )}

              {editSaved && (
                <p
                  className="text-xs font-medium text-emerald-700"
                  role="status"
                >
                  Issue updated and audit note appended.
                </p>
              )}

              <button
                type="submit"
                disabled={isMutationDisabled}
                className="w-full px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
              >
                Save Triage Update
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Live Test Summary Markdown Preview */}
      {testSummaryMd && (
        <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              Live Verification Summary (Markdown)
            </span>
            <button
              type="button"
              onClick={() => setTestSummaryMd("")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Hide
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-800 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {testSummaryMd}
          </pre>
        </section>
      )}
    </div>
  );
}
