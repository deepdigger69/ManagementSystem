// All permission keys in the system.
// The owner (CEO) always has every permission. Administrators get the ones the owner ticks
// in the "Administrators" column of the Permissions page (all by default). Employees get
// permissions from their employee types, plus per-user grants/revokes.
// Setting permissions, approving sign-ups, profile access and admin titles are NOT
// permissions: only the owner can do them (see canSetPermissions in src/lib/roles.ts).

export const PERMISSIONS = {
  "dashboard.view": "View dashboard",

  "bids.view": "View own bids",
  "bids.viewAll": "View all employees' bids",
  "bids.create": "Add bids",
  "bids.edit": "Edit own bids",
  "bids.editAll": "Edit anyone's bids",
  "bids.delete": "Delete own bids",
  "bids.deleteAll": "Delete anyone's bids",
  "bids.status": "Change bid status and schedule interviews from recruiter emails",

  "interviews.view": "View own interviews",
  "interviews.viewAll": "View all interviews",
  "interviews.edit": "Schedule and edit interviews",
  "interviews.editAll": "Edit every caller's interviews",
  "interviews.assign": "Assign interviews (open or to any caller), set job & profile",
  "interviews.attend": "Attend interviews (can be assigned as caller)",

  "offers.view": "View offers from own bids or interviews",
  "offers.viewAll": "View all offers",
  "offers.manage": "Record and edit offers",

  "profiles.view": "View assigned profiles",
  "profiles.viewAll": "View all profiles",
  "profiles.manage": "Create, edit and delete profiles",

  "plans.view": "View own plan",
  "plans.manage": "Manage everyone's plans",

  "charts.view": "View own statistics",
  "charts.viewAll": "View everyone's statistics",

  "announcements.view": "Read announcements",
  "announcements.post": "Post and delete announcements",

  "employees.manage": "Manage employee accounts",
} as const;

export type Permission = keyof typeof PERMISSIONS;

/**
 * "Doing the work" permissions. Admins and the owner manage the team and don't
 * bid or take interviews, so they never get these (employees get them from their types).
 */
export const WORK_PERMISSIONS: Permission[] = ["bids.create", "interviews.attend"];

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: { label: string; keys: Permission[] }[] = [
  { label: "Dashboard", keys: ["dashboard.view"] },
  {
    label: "Bids",
    keys: ["bids.view", "bids.viewAll", "bids.create", "bids.edit", "bids.editAll", "bids.delete", "bids.deleteAll", "bids.status"],
  },
  { label: "Interviews", keys: ["interviews.view", "interviews.viewAll", "interviews.edit", "interviews.editAll", "interviews.assign", "interviews.attend"] },
  { label: "Offers", keys: ["offers.view", "offers.viewAll", "offers.manage"] },
  { label: "Profiles", keys: ["profiles.view", "profiles.viewAll", "profiles.manage"] },
  { label: "Plans", keys: ["plans.view", "plans.manage"] },
  { label: "Charts", keys: ["charts.view", "charts.viewAll"] },
  { label: "Announcements", keys: ["announcements.view", "announcements.post"] },
  { label: "Administration", keys: ["employees.manage"] },
];

export function isPermission(value: string): value is Permission {
  return value in PERMISSIONS;
}
