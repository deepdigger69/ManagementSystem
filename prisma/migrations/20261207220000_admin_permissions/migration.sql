-- CreateTable
CREATE TABLE "RolePermission" (
    "role" TEXT NOT NULL,
    "permission" TEXT NOT NULL,

    PRIMARY KEY ("role", "permission")
);

-- Administrators start with every permission except the work ones (they manage, they don't bid or take interviews).
INSERT INTO "RolePermission" ("role", "permission") VALUES
  ('ADMIN', 'dashboard.view'),
  ('ADMIN', 'bids.view'), ('ADMIN', 'bids.viewAll'), ('ADMIN', 'bids.edit'), ('ADMIN', 'bids.editAll'),
  ('ADMIN', 'bids.delete'), ('ADMIN', 'bids.deleteAll'), ('ADMIN', 'bids.status'),
  ('ADMIN', 'interviews.view'), ('ADMIN', 'interviews.viewAll'), ('ADMIN', 'interviews.edit'),
  ('ADMIN', 'interviews.editAll'), ('ADMIN', 'interviews.assign'),
  ('ADMIN', 'offers.view'), ('ADMIN', 'offers.viewAll'), ('ADMIN', 'offers.manage'),
  ('ADMIN', 'profiles.view'), ('ADMIN', 'profiles.viewAll'), ('ADMIN', 'profiles.manage'),
  ('ADMIN', 'plans.view'), ('ADMIN', 'plans.manage'),
  ('ADMIN', 'charts.view'), ('ADMIN', 'charts.viewAll'),
  ('ADMIN', 'employees.manage');
