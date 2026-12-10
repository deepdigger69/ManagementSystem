"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { effectivePermissions, requirePermission, requireUser } from "@/lib/auth";
import { firstIssue, optionalText, type FormState } from "@/lib/form";
import { isAdminRole, type Role } from "@/lib/roles";

const AnnouncementSchema = z.object({
  title: optionalText.refine((v) => !v || v.length <= 120, "Title must be 120 characters or less"),
  body: z.string().trim().min(1, "Write a message").max(5000, "Message must be 5000 characters or less"),
  important: z.literal("on").optional(),
});

/**
 * Active users who can read announcements and are in the audience, except `exceptId`.
 * Administrators read every post; employees only posts for everyone or for one of their types.
 */
async function readers(exceptId: string, audienceIds: string[]) {
  const [users, rolePermissions] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, id: { not: exceptId } },
      include: { employeeTypes: { include: { permissions: true } }, permissionOverrides: true },
    }),
    prisma.rolePermission.findMany({ where: { role: "ADMIN" } }),
  ]);
  return users
    .filter((u) => effectivePermissions({ ...u, rolePermissions }).has("announcements.view"))
    .filter((u) => isAdminRole(u.role as Role) || audienceIds.length === 0 || u.employeeTypes.some((t) => audienceIds.includes(t.id)))
    .map((u) => u.id);
}

export async function postAnnouncement(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePermission("announcements.post");
  const parsed = AnnouncementSchema.safeParse({
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    important: formData.get("important") ?? undefined,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { title, body, important } = parsed.data;

  // Audience: "everyone", or one or more employee types.
  const everyone = formData.get("everyone") === "on";
  const picked = everyone ? [] : formData.getAll("audience").map(String);
  const audience = picked.length
    ? await prisma.employeeType.findMany({ where: { id: { in: picked } }, select: { id: true } })
    : [];
  if (!everyone && audience.length === 0) return { error: "Choose who the post is for" };
  const audienceIds = audience.map((t) => t.id);

  const post = await prisma.announcement.create({
    data: {
      title,
      body,
      important: important === "on",
      authorId: user.id,
      audience: { connect: audience },
    },
  });

  // Notify everyone who can read it (the bell + the sidebar badge).
  const ids = await readers(user.id, audienceIds);
  const preview = body.replace(/\s+/g, " ");
  await prisma.notification.createMany({
    data: ids.map((userId) => ({
      userId,
      title: `${important ? "Important: " : "Announcement: "}${title ?? `from ${user.nickname}`}`,
      body: preview.length > 140 ? `${preview.slice(0, 137)}…` : preview,
      link: `/announcements#a-${post.id}`,
    })),
  });

  revalidatePath("/", "layout");
  return { ok: ids.length ? `Posted. ${ids.length} ${ids.length === 1 ? "person was" : "people were"} notified.` : "Posted." };
}

/** The author or the owner can delete a post; its unread notifications go with it. */
export async function deleteAnnouncement(id: string): Promise<FormState> {
  const user = await requirePermission("announcements.post");
  const post = await prisma.announcement.findUnique({ where: { id }, select: { authorId: true } });
  if (!post) return { error: "This announcement no longer exists" };
  if (user.role !== "OWNER" && post.authorId !== user.id) return { error: "Only the author or the owner can delete it" };

  await prisma.$transaction([
    prisma.announcement.delete({ where: { id } }),
    prisma.notification.deleteMany({ where: { link: `/announcements#a-${id}` } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: "Announcement deleted" };
}

/** Called when the page is opened: the user has now seen every announcement. */
export async function markAnnouncementsRead() {
  const user = await requireUser();
  const { count } = await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null, link: { startsWith: "/announcements" } },
    data: { readAt: new Date() },
  });
  if (count) revalidatePath("/", "layout");
}
