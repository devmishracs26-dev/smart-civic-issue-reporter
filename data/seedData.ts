import {
  CampusLandmark,
  CivicCollections,
  DemoPersona,
  IssueCategory,
  IssueStatus,
} from "../types/civic";

export const ISSUE_CATEGORIES: IssueCategory[] = [
  "Garbage/Overflowing Bin",
  "Pothole",
  "Streetlight",
  "Water Leakage",
];

export const ISSUE_STATUSES: IssueStatus[] = [
  "Open",
  "In Progress",
  "Resolved",
];

export const DEMO_PERSONAS: DemoPersona[] = [
  { id: "resident_aarav", name: "Aarav Sharma", role: "Resident" },
  { id: "resident_ananya", name: "Ananya Verma", role: "Resident" },
  { id: "resident_rohan", name: "Rohan Kulkarni", role: "Resident" },
  {
    id: "staff_priya",
    name: "Priya Nair",
    role: "Staff",
    department: "Sanitation & Water Works",
  },
  {
    id: "staff_vikram",
    name: "Vikram Singh",
    role: "Staff",
    department: "Roads & Electrical",
  },
  {
    id: "staff_meera",
    name: "Meera Iyer",
    role: "Staff",
    department: "Campus Operations Lead",
  },
];

export const CAMPUS_BOUNDS = {
  minLat: 27.6038,
  maxLat: 27.6078,
  minLng: 77.5912,
  maxLng: 77.5955,
};

export const NEUTRAL_CAMPUS_CENTER = {
  latitude: 27.60570,
  longitude: 77.59330,
};

export const LANDMARK_PRESETS: CampusLandmark[] = [
  {
    name: "Lecture Hall Complex Gate",
    sector: "Academic Block I",
    latitude: 27.60640,
    longitude: 77.59410,
  },
  {
    name: "Central Library Chowk",
    sector: "Central Academic Plaza",
    latitude: 27.60510,
    longitude: 77.59440,
  },
  {
    name: "Boys Hostel Road",
    sector: "West Hostel Wing",
    latitude: 27.60480,
    longitude: 77.59210,
  },
  {
    name: "Academic Block North",
    sector: "North Campus",
    latitude: 27.60690,
    longitude: 77.59240,
  },
  {
    name: "Main Ring Road Gate",
    sector: "NH-19 Entrance",
    latitude: 27.60430,
    longitude: 77.59470,
  },
  {
    name: "Sports Complex Pavilion",
    sector: "South-West Grounds",
    latitude: 27.60590,
    longitude: 77.59170,
  },
];

export const SEED_DATA: CivicCollections = {
  issues: [
    {
      id: "ISS-1001",
      reporter_id: "resident_aarav",
      category: "Garbage/Overflowing Bin",
      landmark: "Lecture Hall Complex Gate",
      latitude: 27.60640,
      longitude: 77.59410,
      description:
        "Green municipal waste bin outside Lecture Hall Complex Gate is overflowing onto the pedestrian walkway after morning classes, blocking foot traffic.",
      status: "Open",
      assigned_to: "",
    },
    {
      id: "ISS-1002",
      reporter_id: "resident_ananya",
      category: "Pothole",
      landmark: "Central Library Chowk",
      latitude: 27.60510,
      longitude: 77.59440,
      description:
        "Deep asphalt pothole along the painted roundabout curb at Central Library Chowk collecting rainwater and creating a hazard for cyclists.",
      status: "In Progress",
      assigned_to: "staff_vikram",
    },
    {
      id: "ISS-1003",
      reporter_id: "resident_rohan",
      category: "Streetlight",
      landmark: "Boys Hostel Road",
      latitude: 27.60480,
      longitude: 77.59210,
      description:
        "LED streetlight pole #14 along Boys Hostel Road fails to illuminate after dusk, leaving a 40-meter stretch of the bend unlit.",
      status: "Open",
      assigned_to: "",
    },
    {
      id: "ISS-1004",
      reporter_id: "resident_aarav",
      category: "Water Leakage",
      landmark: "Academic Block North",
      latitude: 27.60690,
      longitude: 77.59240,
      description:
        "Flanged main supply pipe joint next to the Academic Block North stone walkway is leaking steady clean water onto the pavement.",
      status: "Resolved",
      assigned_to: "staff_priya",
    },
  ],
  photos: [
    {
      issue_id: "ISS-1001",
      path: "/src/assets/images/civic_overflowing_bin_1796795815805.jpg",
    },
    {
      issue_id: "ISS-1002",
      path: "/src/assets/images/civic_campus_pothole_1796795816056.jpg",
    },
    {
      issue_id: "ISS-1003",
      path: "/src/assets/images/civic_streetlight_outage_1796795816564.jpg",
    },
    {
      issue_id: "ISS-1004",
      path: "/src/assets/images/civic_water_leakage_1796795815782.jpg",
    },
  ],
  updates: [
    {
      issue_id: "ISS-1002",
      staff_id: "staff_vikram",
      status: "In Progress",
      note: "Site inspected and safety cones placed around the curb cavity. Cold-mix asphalt crew scheduled for afternoon patching.",
      created_at: "2026-12-08T09:30:00.000Z",
    },
    {
      issue_id: "ISS-1004",
      staff_id: "staff_priya",
      status: "In Progress",
      note: "Isolation valve closed on North Wing feeder line. Maintenance team replacing worn rubber flange gasket.",
      created_at: "2026-12-07T11:15:00.000Z",
    },
    {
      issue_id: "ISS-1004",
      staff_id: "staff_priya",
      status: "Resolved",
      note: "Flange bolts torqued and gasket replaced. Pressure test passed with zero seepage across the stone walkway.",
      created_at: "2026-12-07T16:40:00.000Z",
    },
  ],
  followers: [
    { issue_id: "ISS-1001", user_id: "resident_aarav" },
    { issue_id: "ISS-1001", user_id: "resident_ananya" },
    { issue_id: "ISS-1002", user_id: "resident_ananya" },
    { issue_id: "ISS-1002", user_id: "resident_rohan" },
    { issue_id: "ISS-1003", user_id: "resident_rohan" },
    { issue_id: "ISS-1004", user_id: "resident_aarav" },
  ],
};
