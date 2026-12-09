import { useEffect, useMemo, useState } from "react";
import { TopNav } from "./components/TopNav";
import { WorkspaceBar } from "./components/WorkspaceBar";
import { DEMO_PERSONAS } from "./data/seedData";
import { BrowseIssuesPage } from "./pages/BrowseIssuesPage";
import { IssueDetailsPage } from "./pages/IssueDetailsPage";
import { ReportIssuePage } from "./pages/ReportIssuePage";
import { StaffDashboardPage } from "./pages/StaffDashboardPage";
import {
  createIssueInput,
  createStaffUpdateRecord,
  ensureFollowerRecord,
  loadOrSeedCollections,
  resetDemoCollections,
  saveCollections,
  toggleFollowerRecord,
} from "./store/civicStore";
import {
  CivicCollections,
  IssueCategory,
  IssueStatus,
  PageKey,
  UserRole,
} from "./types/civic";

export default function App() {
  const [collections, setCollections] = useState<CivicCollections>(() =>
    loadOrSeedCollections()
  );
  const [activePage, setActivePage] = useState<PageKey>("browse");
  const [activeRole, setActiveRole] = useState<UserRole>("Resident");
  const [activePersonaId, setActivePersonaId] =
    useState<string>("resident_aarav");
  const [selectedIssueId, setSelectedIssueId] = useState<string>(
    () => collections.issues[0]?.id ?? "ISS-1001"
  );
  const [bannerMessage, setBannerMessage] = useState<string>("");

  // Persist every collection mutation to localStorage
  useEffect(() => {
    saveCollections(collections);
  }, [collections]);

  // Auto-dismiss transient feedback banners
  useEffect(() => {
    if (!bannerMessage) return;
    const timer = window.setTimeout(() => setBannerMessage(""), 3200);
    return () => window.clearTimeout(timer);
  }, [bannerMessage]);

  const activePersona = useMemo(() => {
    const match = DEMO_PERSONAS.find(
      (p) => p.id === activePersonaId && p.role === activeRole
    );
    if (match) return match;
    return DEMO_PERSONAS.find((p) => p.role === activeRole) ?? DEMO_PERSONAS[0];
  }, [activePersonaId, activeRole]);

  const handleRoleChange = (nextRole: UserRole) => {
    setActiveRole(nextRole);
    const defaultForRole = DEMO_PERSONAS.find((p) => p.role === nextRole);
    if (defaultForRole) {
      setActivePersonaId(defaultForRole.id);
    }
  };

  const handleResetDemo = () => {
    const fresh = resetDemoCollections();
    setCollections(fresh);
    setSelectedIssueId(fresh.issues[0]?.id ?? "ISS-1001");
    setBannerMessage("Demo dataset restored to initial campus records.");
  };

  const handleToggleFollow = (issueId: string) => {
    setCollections((prev) => ({
      ...prev,
      followers: toggleFollowerRecord(
        prev.followers,
        issueId,
        activePersona.id
      ),
    }));
  };

  const handleOpenDetails = (issueId: string) => {
    setSelectedIssueId(issueId);
    setActivePage("details");
  };

  const handleFollowExistingIssue = (issueId: string) => {
    setCollections((prev) => ({
      ...prev,
      followers: ensureFollowerRecord(
        prev.followers,
        issueId,
        activePersona.id
      ),
    }));
    setSelectedIssueId(issueId);
    setActivePage("details");
    setBannerMessage(`Following existing issue ${issueId}.`);
  };

  const handleCreateReport = (payload: {
    category: IssueCategory;
    landmark: string;
    latitude: number;
    longitude: number;
    description: string;
    photoPath?: string;
  }) => {
    const newIssue = createIssueInput({
      existingIssues: collections.issues,
      reporter_id: activePersona.id,
      category: payload.category,
      landmark: payload.landmark,
      latitude: payload.latitude,
      longitude: payload.longitude,
      description: payload.description,
    });

    setCollections((prev) => ({
      ...prev,
      issues: [newIssue, ...prev.issues],
      photos: payload.photoPath
        ? [...prev.photos, { issue_id: newIssue.id, path: payload.photoPath }]
        : prev.photos,
    }));

    setSelectedIssueId(newIssue.id);
    setActivePage("details");
    setBannerMessage(`Issue ${newIssue.id} submitted as Open and Unassigned.`);
  };

  const handleStaffUpdate = (params: {
    issueId: string;
    assigned_to: string;
    status: IssueStatus;
    note: string;
  }) => {
    if (activeRole !== "Staff") return;
    const trimmedNote = params.note.trim();
    if (!trimmedNote) return;

    const newUpdate = createStaffUpdateRecord({
      issue_id: params.issueId,
      staff_id: activePersona.id,
      status: params.status,
      note: trimmedNote,
    });

    setCollections((prev) => ({
      ...prev,
      issues: prev.issues.map((item) =>
        item.id === params.issueId
          ? {
              ...item,
              assigned_to: params.assigned_to,
              status: params.status,
            }
          : item
      ),
      updates: [...prev.updates, newUpdate],
    }));
    setBannerMessage(`Saved staff update for ${params.issueId}.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-slate-900">
      <TopNav
        activePage={activePage}
        onNavigate={setActivePage}
        activeRole={activeRole}
        onRoleChange={handleRoleChange}
        onResetDemo={handleResetDemo}
      />

      <WorkspaceBar
        activeRole={activeRole}
        activePersona={activePersona}
        onPersonaChange={setActivePersonaId}
        issues={collections.issues}
        followers={collections.followers}
      />

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {bannerMessage && (
          <div
            role="status"
            className="mb-6 px-4 py-2.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-md flex items-center justify-between gap-4"
          >
            <span>{bannerMessage}</span>
            <button
              type="button"
              onClick={() => setBannerMessage("")}
              className="text-blue-700 hover:text-blue-900 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activePage === "browse" && (
          <BrowseIssuesPage
            issues={collections.issues}
            photos={collections.photos}
            updates={collections.updates}
            followers={collections.followers}
            activePersona={activePersona}
            onToggleFollow={handleToggleFollow}
            onOpenDetails={handleOpenDetails}
            onGoToReport={() => setActivePage("report")}
          />
        )}

        {activePage === "report" && (
          <ReportIssuePage
            issues={collections.issues}
            activePersona={activePersona}
            onSubmitReport={handleCreateReport}
            onFollowExistingIssue={handleFollowExistingIssue}
            onCancel={() => setActivePage("browse")}
          />
        )}

        {activePage === "details" && (
          <IssueDetailsPage
            issues={collections.issues}
            photos={collections.photos}
            updates={collections.updates}
            followers={collections.followers}
            selectedIssueId={selectedIssueId}
            onSelectIssueId={setSelectedIssueId}
            activeRole={activeRole}
            activePersona={activePersona}
            onSwitchToStaff={() => handleRoleChange("Staff")}
            onToggleFollow={handleToggleFollow}
            onStaffUpdate={handleStaffUpdate}
            onBackToBrowse={() => setActivePage("browse")}
          />
        )}

        {activePage === "staff" && (
          <StaffDashboardPage
            issues={collections.issues}
            photos={collections.photos}
            updates={collections.updates}
            followers={collections.followers}
            activeRole={activeRole}
            activePersona={activePersona}
            onSwitchToStaff={() => handleRoleChange("Staff")}
            onOpenDetails={handleOpenDetails}
            onStaffUpdate={handleStaffUpdate}
          />
        )}
      </main>
    </div>
  );
}
