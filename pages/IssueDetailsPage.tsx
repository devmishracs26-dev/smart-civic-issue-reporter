import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, BookmarkCheck, ShieldCheck } from "lucide-react";
import { LeafletIssueMap } from "../components/LeafletIssueMap";
import { SafeIssueImage } from "../components/SafeIssueImage";
import {
  formatTimestamp,
  getPersonaName,
  StatusIndicator,
} from "../components/StatusIndicator";
import { DEMO_PERSONAS, ISSUE_STATUSES } from "../data/seedData";
import {
  DemoPersona,
  FollowerRecord,
  IssueRecord,
  IssueStatus,
  PhotoRecord,
  UpdateRecord,
  UserRole,
} from "../types/civic";

interface IssueDetailsPageProps {
  issues: IssueRecord[];
  photos: PhotoRecord[];
  updates: UpdateRecord[];
  followers: FollowerRecord[];
  selectedIssueId: string;
  onSelectIssueId: (id: string) => void;
  activeRole: UserRole;
  activePersona: DemoPersona;
  onSwitchToStaff: () => void;
  onToggleFollow: (issueId: string) => void;
  onStaffUpdate: (params: {
    issueId: string;
    assigned_to: string;
    status: IssueStatus;
    note: string;
  }) => void;
  onBackToBrowse: () => void;
}

export function IssueDetailsPage({
  issues,
  photos,
  updates,
  followers,
  selectedIssueId,
  onSelectIssueId,
  activeRole,
  activePersona,
  onSwitchToStaff,
  onToggleFollow,
  onStaffUpdate,
  onBackToBrowse,
}: IssueDetailsPageProps) {
  const issue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? issues[0] ?? null,
    [issues, selectedIssueId]
  );

  const staffPersonas = useMemo(
    () => DEMO_PERSONAS.filter((p) => p.role === "Staff"),
    []
  );

  const [assignedTo, setAssignedTo] = useState<string>(issue?.assigned_to ?? "");
  const [nextStatus, setNextStatus] = useState<IssueStatus>(
    issue?.status ?? "Open"
  );
  const [note, setNote] = useState<string>("");
  const [triageError, setTriageError] = useState<string>("");
  const [triageSaved, setTriageSaved] = useState<boolean>(false);

  useEffect(() => {
    if (issue) {
      setAssignedTo(issue.assigned_to);
      setNextStatus(issue.status);
      setNote("");
      setTriageError("");
      setTriageSaved(false);
    }
  }, [issue?.id, issue?.assigned_to, issue?.status]);

  if (!issue) {
    return (
      <div className="border border-slate-200 rounded-lg bg-white p-10 text-center space-y-3">
        <p className="text-base font-semibold text-slate-900">
          No issues available in the ledger
        </p>
        <p className="text-sm text-slate-600">
          Report a new civic issue or reset demo data to inspect issue details.
        </p>
        <button
          type="button"
          onClick={onBackToBrowse}
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors cursor-pointer"
        >
          Go to Browse Issues
        </button>
      </div>
    );
  }

  const isMutationDisabled = activeRole !== "Staff";
  const issuePhotos = photos.filter((p) => p.issue_id === issue.id);
  // Chronological ascending order (oldest -> newest) for transparent status trail
  const issueUpdates = updates
    .filter((u) => u.issue_id === issue.id)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  const issueFollowers = followers.filter((f) => f.issue_id === issue.id);
  const isFollowing = issueFollowers.some(
    (f) => f.user_id === activePersona.id
  );

  const handleTriageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTriageError("");
    setTriageSaved(false);

    if (isMutationDisabled) {
      setTriageError(
        "Only Staff members can assign issues or change status. Switch role to Staff first."
      );
      return;
    }

    const trimmedNote = note.trim();
    if (!trimmedNote) {
      setTriageError(
        "A trimmed non-empty note is required for every status change or staff update. Whitespace-only notes are rejected."
      );
      return;
    }

    onStaffUpdate({
      issueId: issue.id,
      assigned_to: assignedTo,
      status: nextStatus,
      note: trimmedNote,
    });
    setNote("");
    setTriageSaved(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar with Back + Issue Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToBrowse}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Browse</span>
          </button>
          <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
            {issue.id}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="issue-switcher"
            className="text-xs font-medium text-slate-600 whitespace-nowrap"
          >
            Inspect Record:
          </label>
          <select
            id="issue-switcher"
            value={issue.id}
            onChange={(e) => onSelectIssueId(e.target.value)}
            className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {issues.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} — {item.landmark} ({item.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Dossier Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Dossier & Timeline */}
        <div className="lg:col-span-7 space-y-6">
          <section className="border border-slate-200 rounded-lg bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {issue.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">
                    {issue.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Reported by {getPersonaName(issue.reporter_id)}</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {issue.landmark}
                </h1>
              </div>

              <StatusIndicator status={issue.status} />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {issue.description}
            </p>

            {/* Key Facts Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="block text-slate-500">Coordinates</span>
                <span className="mt-0.5 block font-mono tabular-nums font-medium text-slate-900">
                  {issue.latitude.toFixed(5)}° N, {issue.longitude.toFixed(5)}° E
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Assigned Staff</span>
                <span className="mt-0.5 block font-medium text-slate-900">
                  {getPersonaName(issue.assigned_to)}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Followers</span>
                <span className="mt-0.5 block font-mono tabular-nums font-medium text-slate-900">
                  {issueFollowers.length}{" "}
                  {issueFollowers.length === 1 ? "resident" : "residents"}
                </span>
              </div>
            </div>

            {/* Idempotent Follow Action Bar */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                {issueFollowers.length > 0 ? (
                  <span>
                    Followed by{" "}
                    <span className="font-medium text-slate-800">
                      {issueFollowers
                        .map((f) => getPersonaName(f.user_id))
                        .join(", ")}
                    </span>
                  </span>
                ) : (
                  <span>No followers yet. Follow to track updates.</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onToggleFollow(issue.id)}
                aria-pressed={isFollowing}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isFollowing
                    ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                    : "bg-blue-600 border-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {isFollowing ? (
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isFollowing ? "Following Issue" : "Follow Issue"}
                </span>
              </button>
            </div>
          </section>

          {/* Attached Photos */}
          <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Attached Photo Evidence
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {issuePhotos.length}{" "}
                {issuePhotos.length === 1 ? "photo" : "photos"}
              </span>
            </div>

            {issuePhotos.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No photo evidence was attached to this report.
              </div>
            ) : (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {issuePhotos.map((photo, idx) => (
                  <div
                    key={`${photo.issue_id}-${idx}`}
                    className="border border-slate-200 rounded-md overflow-hidden bg-slate-50"
                  >
                    <SafeIssueImage
                      src={photo.path}
                      alt={`${issue.category} near ${issue.landmark}`}
                      className="w-full h-56 object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Chronological Updates Timeline */}
          <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Chronological Status Trail
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {issueUpdates.length}{" "}
                {issueUpdates.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            {issueUpdates.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No staff updates posted yet. Current status remains{" "}
                <strong className="font-semibold text-slate-700">
                  {issue.status}
                </strong>
                .
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {issueUpdates.map((upd, idx) => (
                  <li key={`${upd.created_at}-${idx}`} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <StatusIndicator status={upd.status} />
                        <span className="font-semibold text-slate-900">
                          {getPersonaName(upd.staff_id)}
                        </span>
                        <span className="font-mono text-slate-500">
                          ({upd.staff_id})
                        </span>
                      </div>
                      <span
                        title={upd.created_at}
                        className="text-xs font-mono tabular-nums text-slate-500"
                      >
                        {formatTimestamp(upd.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {upd.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Read-Only Leaflet Pin + Staff Triage Panel */}
        <div className="lg:col-span-5 space-y-6">
          <LeafletIssueMap
            mode="focus"
            issues={[issue]}
            selectedIssueId={issue.id}
            heightClass="h-[300px]"
          />

          <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Staff Triage & Status Update
              </h2>
              <ShieldCheck
                className="w-4 h-4 text-slate-500"
                aria-hidden="true"
              />
            </div>

            {isMutationDisabled && (
              <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-amber-900 leading-relaxed">
                  Controls are disabled because the active role is{" "}
                  <strong>Resident</strong>. Only <strong>Staff</strong> can assign{" "}
                  <code className="font-mono">assigned_to</code> or change{" "}
                  <code className="font-mono">status</code>.
                </p>
                <button
                  type="button"
                  onClick={onSwitchToStaff}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Switch to Staff Role
                </button>
              </div>
            )}

            <form onSubmit={handleTriageSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="details-assign"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Assigned Staff Member (assigned_to)
                </label>
                <select
                  id="details-assign"
                  value={assignedTo}
                  disabled={isMutationDisabled}
                  onChange={(e) => setAssignedTo(e.target.value)}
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
                  htmlFor="details-status"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Update Status
                </label>
                <select
                  id="details-status"
                  value={nextStatus}
                  disabled={isMutationDisabled}
                  onChange={(e) => setNextStatus(e.target.value as IssueStatus)}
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
                  htmlFor="details-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Required Work / Status Note{" "}
                  {!isMutationDisabled && `(logged as ${activePersona.name})`}
                </label>
                <textarea
                  id="details-note"
                  rows={3}
                  value={note}
                  disabled={isMutationDisabled}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (triageError) setTriageError("");
                  }}
                  placeholder="Required: describe inspection, assignment, or resolution action..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </div>

              {triageError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {triageError}
                </p>
              )}

              {triageSaved && (
                <p
                  className="text-xs font-medium text-emerald-700"
                  role="status"
                >
                  Status updated and entry appended to chronological trail.
                </p>
              )}

              <button
                type="submit"
                disabled={isMutationDisabled}
                className="w-full px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
              >
                Post Update & Save
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
