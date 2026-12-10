import type { Permission } from "@/lib/permissions";

export type NavIcon =
  | "dashboard"
  | "bids"
  | "interviews"
  | "offers"
  | "profiles"
  | "plans"
  | "charts"
  | "announcements"
  | "employees"
  | "permissions";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  section: "Workspace" | "Administration";
  anyOf?: Permission[];
  ownerOnly?: boolean;
};

// A page shows in the sidebar if the user has any of `anyOf` (or it has none).
// `ownerOnly` pages show only to the owner.
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "dashboard", section: "Workspace", anyOf: ["dashboard.view"] },
  { href: "/bids", label: "Bids", icon: "bids", section: "Workspace", anyOf: ["bids.view", "bids.viewAll"] },
  {
    href: "/interviews",
    label: "Interviews",
    icon: "interviews",
    section: "Workspace",
    anyOf: ["interviews.view", "interviews.viewAll"],
  },
  { href: "/offers", label: "Offers", icon: "offers", section: "Workspace", anyOf: ["offers.view", "offers.viewAll"] },
  {
    href: "/profiles",
    label: "Profiles",
    icon: "profiles",
    section: "Workspace",
    anyOf: ["profiles.view", "profiles.viewAll", "profiles.manage"],
  },
  { href: "/plans", label: "Plans", icon: "plans", section: "Workspace", anyOf: ["plans.view", "plans.manage"] },
  { href: "/charts", label: "Analytics", icon: "charts", section: "Workspace", anyOf: ["charts.view", "charts.viewAll"] },
  {
    href: "/announcements",
    label: "Announcements",
    icon: "announcements",
    section: "Workspace",
    anyOf: ["announcements.view", "announcements.post"],
  },
  { href: "/users", label: "Users", icon: "employees", section: "Administration", anyOf: ["employees.manage"] },
  {
    href: "/permissions",
    label: "Permissions",
    icon: "permissions",
    section: "Administration",
    ownerOnly: true,
  },
];

/** Labels for breadcrumb segments. */
export const SEGMENT_LABELS: Record<string, string> = {
  bids: "Bids",
  interviews: "Interviews",
  offers: "Offers",
  profiles: "Profiles",
  plans: "Plans",
  charts: "Analytics",
  announcements: "Announcements",
  users: "Users",
  permissions: "Permissions",
  account: "My account",
  new: "New",
  requests: "Sign-up requests",
};
