import { IssueCategory, IssueRecord } from "../types/civic";

export interface DuplicateMatch {
  issue: IssueRecord;
  score: number;
  distanceMeters: number;
  categoryScore: number;
  landmarkScore: number;
  proximityScore: number;
  sharedTokens: string[];
}

const STOP_WORDS = new Set(["the", "a", "an", "and", "or", "at", "of"]);

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function normalizeLandmarkTokens(landmark: string): Set<string> {
  const cleaned = landmark
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return new Set(cleaned);
}

/**
 * Deterministic rule-based duplicate scorer over Open issues only:
 * category match (40) + normalized landmark token overlap (35) + Haversine proximity <= 150m (25)
 */
export function findDuplicateOpenIssues(params: {
  issues: IssueRecord[];
  category: IssueCategory;
  landmark: string;
  latitude: number;
  longitude: number;
}): DuplicateMatch[] {
  const inputTokens = normalizeLandmarkTokens(params.landmark);
  const matches: DuplicateMatch[] = [];

  for (const issue of params.issues) {
    if (issue.status !== "Open") continue;

    const categoryScore = issue.category === params.category ? 40 : 0;

    const issueTokens = normalizeLandmarkTokens(issue.landmark);
    const sharedTokens: string[] = [];
    for (const token of inputTokens) {
      if (issueTokens.has(token)) {
        sharedTokens.push(token);
      }
    }

    const unionSize = new Set([...inputTokens, ...issueTokens]).size;
    const landmarkScore =
      unionSize > 0 && sharedTokens.length > 0
        ? Math.round((sharedTokens.length / unionSize) * 35)
        : 0;

    const distanceMeters = Math.round(
      haversineDistanceMeters(
        params.latitude,
        params.longitude,
        issue.latitude,
        issue.longitude
      )
    );
    const proximityScore = distanceMeters <= 150 ? 25 : 0;

    const score = categoryScore + landmarkScore + proximityScore;

    // Require at least one location or landmark signal so unrelated Open issues far away don't trigger solely on category
    if (score > 0 && (landmarkScore > 0 || proximityScore > 0)) {
      matches.push({
        issue,
        score,
        distanceMeters,
        categoryScore,
        landmarkScore,
        proximityScore,
        sharedTokens,
      });
    }
  }

  return matches.sort(
    (a, b) => b.score - a.score || a.distanceMeters - b.distanceMeters
  );
}
