import { useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, Plus, Search } from "lucide-react";
import { KpiStrip } from "../components/KpiStrip";
import { LeafletIssueMap } from "../components/LeafletIssueMap";
import { SafeIssueImage } from "../components/SafeIssueImage";
import { getPersonaName, StatusIndicator } from "../components/StatusIndicator";
import { ISSUE_CATEGORIES, ISSUE_STATUSES } from "../data/seedData";
import {
  DemoPersona,
  FollowerRecord,
  IssueCategory,
  IssueRecord,
  IssueStatus,
  PhotoRecord,
  UpdateRecord,
} from "../types/civic";

interface BrowseIssuesPageProps {
  issues: IssueRecord[];
  photos: PhotoRecord[];
  updates: UpdateRecord[];
  followers: FollowerRecord[];
  activePersona: DemoPersona;
  onToggleFollow: (issueId: string) => void;
  onOpenDetails: (issueId: string) => void;
  onGoToReport: () => void;
}

type SortOption = "newest" | "most_followed";

function parseIssueNumber(id: string): number {
  const match = /^ISS-(\d+)$/.exec(id);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export function BrowseIssuesPage({
  issues,
  photos,
  updates,
  followers,
  activePersona,
  onToggleFollow,
  onOpenDetails,
  onGoToReport,
}: BrowseIssuesPageProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "All">("All");
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | "All">(
    "All"
  );
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [highlightedId, setHighlightedId] = useState<string>(
    issues[0]?.id ?? ""
  );

  const followerCountByIssue = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of followers) {
      map.set(f.issue_id, (map.get(f.issue_id) ?? 0) + 1);
    }
    return map;
  }, [followers]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = issues.filter((issue) => {
      if (statusFilter !== "All" && issue.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== "All" && issue.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const haystack =
          `${issue.id} ${issue.category} ${issue.landmark} ${issue.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return matched.slice().sort((a, b) => {
      if (sortBy === "most_followed") {
        const diff =
          (followerCountByIssue.get(b.id) ?? 0) -
          (followerCountByIssue.get(a.id) ?? 0);
        if (diff !== 0) return diff;
      }
      return parseIssueNumber(b.id) - parseIssueNumber(a.id);
    });
  }, [
    issues,
    statusFilter,
    categoryFilter,
    searchQuery,
    sortBy,
    followerCountByIssue,
  ]);

  const activePinIssue = useMemo(() => {
    return (
      filteredIssues.find((i) => i.id === highlightedId) ??
      filteredIssues[0] ??
      null
    );
  }, [filteredIssues, highlightedId]);

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setCategoryFilter("All");
    setSortBy("newest");
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Browse Issues
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Public campus and municipal issue ledger. Select an entry or map pin to inspect updates or follow resolution progress.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToReport}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Report Issue</span>
        </button>
      </div>

      {/* KPI Strip */}
      <KpiStrip issues={issues} followers={followers} />

      {/* Filter & Sort Toolbar */}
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
              placeholder="Search landmark, ID, or description..."
              aria-label="Search civic issues"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as IssueCategory | "All")
            }
            aria-label="Filter by category"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort issues"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="newest">Sort: Newest</option>
            <option value="most_followed">Sort: Most Followed</option>
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter by status"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md"
        >
          {(["All", ...ISSUE_STATUSES] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Ledger List + Interactive Leaflet Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Ledger */}
        <div className="lg:col-span-7 border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
            <span className="text-xs font-semibold text-slate-700">
              Reported Issues
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Showing {filteredIssues.length} of {issues.length}
            </span>
          </div>

          {filteredIssues.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900">
                No issues match your current filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adjust your search keywords, category, or status selection to see matching reports.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {filteredIssues.map((issue) => {
                const issuePhoto = photos.find((p) => p.issue_id === issue.id);
                const issueUpdates = updates.filter(
                  (u) => u.issue_id === issue.id
                );
                const issueFollowers = followers.filter(
                  (f) => f.issue_id === issue.id
                );
                const isFollowing = issueFollowers.some(
                  (f) => f.user_id === activePersona.id
                );
                const isHighlighted = activePinIssue?.id === issue.id;

                return (
                  <li
                    key={issue.id}
                    onMouseEnter={() => setHighlightedId(issue.id)}
                    className={`p-4 transition-colors ${
                      isHighlighted
                        ? "bg-blue-50/40"
                        : "bg-white hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {issue.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700">
                            {issue.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {issue.latitude.toFixed(5)},{" "}
                            {issue.longitude.toFixed(5)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenDetails(issue.id)}
                            className="text-left text-base font-semibold text-slate-900 hover:text-blue-600 transition-colors cursor-pointer"
                          >
                            {issue.landmark}
                          </button>
                          <StatusIndicator status={issue.status} />
                        </div>

                        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {issue.description}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                            <span>
                              Reporter: {getPersonaName(issue.reporter_id)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Assigned: {getPersonaName(issue.assigned_to)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {issueUpdates.length}{" "}
                              {issueUpdates.length === 1 ? "update" : "updates"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleFollow(issue.id)}
                              aria-pressed={isFollowing}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isFollowing
                                  ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {isFollowing ? (
                                <BookmarkCheck
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Bookmark
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{isFollowing ? "Following" : "Follow"}</span>
                              <span className="font-mono tabular-nums text-[11px] pl-0.5">
                                ({issueFollowers.length})
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenDetails(issue.id)}
                              className="px-3 py-1 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              View Details
                            </button>
                          </div>
                        </div>
                      </div>

                      {issuePhoto && (
                        <button
                          type="button"
                          onClick={() => onOpenDetails(issue.id)}
                          className="hidden sm:block w-24 h-20 rounded-md overflow-hidden border border-slate-200 shrink-0 cursor-pointer"
                          aria-label={`Inspect photo for ${issue.id}`}
                        >
                          <SafeIssueImage
                            src={issuePhoto.path}
                            alt={`${issue.category} at ${issue.landmark}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right Interactive Leaflet Map */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-4">
          <LeafletIssueMap
            mode="browse"
            issues={filteredIssues}
            selectedIssueId={activePinIssue?.id}
            onSelectIssue={(id) => setHighlightedId(id)}
            heightClass="h-[340px]"
          />

          {activePinIssue && (
            <div className="border border-slate-200 rounded-lg bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                  {activePinIssue.id} · {activePinIssue.category}
                </span>
                <StatusIndicator status={activePinIssue.status} />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {activePinIssue.landmark}
              </p>
              <p className="text-xs text-slate-600 line-clamp-2">
                {activePinIssue.description}
              </p>
              <div className="pt-1 flex items-center justify-between gap-3">
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {activePinIssue.latitude.toFixed(5)}° N,{" "}
                  {activePinIssue.longitude.toFixed(5)}° E
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDetails(activePinIssue.id)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Issue Details
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
