import { SEED_DATA } from "../data/seedData";
import {
  CivicCollections,
  FollowerRecord,
  IssueCategory,
  IssueRecord,
  IssueStatus,
  PhotoRecord,
  UpdateRecord,
} from "../types/civic";

export const STORAGE_KEYS = {
  SEEDED_VERSION: "civic_seeded_v1",
  ISSUES: "civic_issues_v1",
  PHOTOS: "civic_photos_v1",
  UPDATES: "civic_updates_v1",
  FOLLOWERS: "civic_followers_v1",
} as const;

function cloneSeed(): CivicCollections {
  return {
    issues: SEED_DATA.issues.map((item) => ({ ...item })),
    photos: SEED_DATA.photos.map((item) => ({ ...item })),
    updates: SEED_DATA.updates.map((item) => ({ ...item })),
    followers: SEED_DATA.followers.map((item) => ({ ...item })),
  };
}

export function sanitizePhotoPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return "";
  // Explicitly reject Windows/browser fakepath strings
  if (/fakepath/i.test(trimmed) || /^[a-zA-Z]:\\/.test(trimmed)) {
    return "";
  }
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("/src/assets/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  return "";
}

function deduplicateFollowers(followers: FollowerRecord[]): FollowerRecord[] {
  const seen = new Set<string>();
  const unique: FollowerRecord[] = [];
  for (const entry of followers) {
    if (!entry.issue_id || !entry.user_id) continue;
    const key = `${entry.issue_id}::${entry.user_id}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ issue_id: entry.issue_id, user_id: entry.user_id });
    }
  }
  return unique;
}

function safeParseArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveCollections(collections: CivicCollections): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ISSUES, JSON.stringify(collections.issues));
    localStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(collections.photos));
    localStorage.setItem(
      STORAGE_KEYS.UPDATES,
      JSON.stringify(collections.updates)
    );
    localStorage.setItem(
      STORAGE_KEYS.FOLLOWERS,
      JSON.stringify(deduplicateFollowers(collections.followers))
    );
  } catch (err) {
    console.error("Failed to save civic collections to localStorage:", err);
  }
}

/**
 * Seeds demo data ONCE when civic_seeded_v1 is not set.
 * Subsequent reloads read directly from localStorage and never overwrite user edits.
 */
export function loadOrSeedCollections(): CivicCollections {
  const isSeeded = localStorage.getItem(STORAGE_KEYS.SEEDED_VERSION) === "true";

  if (!isSeeded) {
    const seeded = cloneSeed();
    saveCollections(seeded);
    localStorage.setItem(STORAGE_KEYS.SEEDED_VERSION, "true");
    return seeded;
  }

  const issues = safeParseArray<IssueRecord>(STORAGE_KEYS.ISSUES);
  const photos = safeParseArray<PhotoRecord>(STORAGE_KEYS.PHOTOS)
    .map((p) => ({
      issue_id: p.issue_id,
      path: sanitizePhotoPath(p.path),
    }))
    .filter((p) => Boolean(p.issue_id && p.path));
  const updates = safeParseArray<UpdateRecord>(STORAGE_KEYS.UPDATES);
  const followers = deduplicateFollowers(
    safeParseArray<FollowerRecord>(STORAGE_KEYS.FOLLOWERS)
  );

  return { issues, photos, updates, followers };
}

export function resetDemoCollections(): CivicCollections {
  const seeded = cloneSeed();
  saveCollections(seeded);
  localStorage.setItem(STORAGE_KEYS.SEEDED_VERSION, "true");
  return seeded;
}

export function generateNextIssueId(issues: IssueRecord[]): string {
  let maxNum = 1000;
  for (const issue of issues) {
    const match = /^ISS-(\d+)$/.exec(issue.id);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `ISS-${maxNum + 1}`;
}

export function createIssueInput(params: {
  existingIssues: IssueRecord[];
  reporter_id: string;
  category: IssueCategory;
  landmark: string;
  latitude: number;
  longitude: number;
  description: string;
}): IssueRecord {
  return {
    id: generateNextIssueId(params.existingIssues),
    reporter_id: params.reporter_id,
    category: params.category,
    landmark: params.landmark.trim(),
    latitude: Number(params.latitude.toFixed(5)),
    longitude: Number(params.longitude.toFixed(5)),
    description: params.description.trim(),
    // Invariant: New reports always start with status = "Open" and assigned_to = ""
    status: "Open",
    assigned_to: "",
  };
}

/**
 * Idempotent follow toggle: one user_id can follow a given issue_id at most once.
 */
export function toggleFollowerRecord(
  followers: FollowerRecord[],
  issueId: string,
  userId: string
): FollowerRecord[] {
  const clean = deduplicateFollowers(followers);
  const exists = clean.some(
    (f) => f.issue_id === issueId && f.user_id === userId
  );
  if (exists) {
    return clean.filter(
      (f) => !(f.issue_id === issueId && f.user_id === userId)
    );
  }
  return [...clean, { issue_id: issueId, user_id: userId }];
}

/**
 * Idempotent follow-only helper: adds { issue_id, user_id } if not already present.
 */
export function ensureFollowerRecord(
  followers: FollowerRecord[],
  issueId: string,
  userId: string
): FollowerRecord[] {
  const clean = deduplicateFollowers(followers);
  const exists = clean.some(
    (f) => f.issue_id === issueId && f.user_id === userId
  );
  if (exists) return clean;
  return [...clean, { issue_id: issueId, user_id: userId }];
}

export function createStaffUpdateRecord(params: {
  issue_id: string;
  staff_id: string;
  status: IssueStatus;
  note: string;
}): UpdateRecord {
  return {
    issue_id: params.issue_id,
    staff_id: params.staff_id,
    status: params.status,
    note: params.note.trim(),
    created_at: new Date().toISOString(),
  };
}
