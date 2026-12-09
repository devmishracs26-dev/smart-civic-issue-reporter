export type IssueCategory =
  | "Garbage/Overflowing Bin"
  | "Pothole"
  | "Streetlight"
  | "Water Leakage";

export type IssueStatus = "Open" | "In Progress" | "Resolved";

export type UserRole = "Resident" | "Staff";

export type PageKey = "browse" | "report" | "details" | "staff";

export interface IssueRecord {
  id: string;
  reporter_id: string;
  category: IssueCategory;
  landmark: string;
  latitude: number;
  longitude: number;
  description: string;
  status: IssueStatus;
  assigned_to: string;
}

export interface PhotoRecord {
  issue_id: string;
  path: string;
}

export interface UpdateRecord {
  issue_id: string;
  staff_id: string;
  status: IssueStatus;
  note: string;
  created_at: string;
}

export interface FollowerRecord {
  issue_id: string;
  user_id: string;
}

export interface CivicCollections {
  issues: IssueRecord[];
  photos: PhotoRecord[];
  updates: UpdateRecord[];
  followers: FollowerRecord[];
}

export interface DemoPersona {
  id: string;
  name: string;
  role: UserRole;
  department?: string;
}

export interface CampusLandmark {
  name: string;
  sector: string;
  latitude: number;
  longitude: number;
}
