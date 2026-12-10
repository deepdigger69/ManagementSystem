import { Megaphone, TriangleAlert, Users } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TEAM_TIME_ZONE, teamDate, teamToday } from "@/lib/team-time";
import { isAdminRole, type Role } from "@/lib/roles";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { roleLabel } from "@/components/ui/role-badge";
import { Composer, DeleteAnnouncement, NewTag, SeenTracker } from "./announcement-forms";
import { deleteAnnouncement, markAnnouncementsRead, postAnnouncement } from "./actions";

const time = new Intl.DateTimeFormat("en-US", { timeZone: TEAM_TIME_ZONE, hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-US", { timeZone: TEAM_TIME_ZONE, month: "short", day: "numeric", year: "numeric" });

function when(d: Date) {
  const today = teamToday();
  const yesterday = teamDate(new Date(Date.now() - 86_400_000));
  const date = teamDate(d);
  const label = date === today ? "Today" : date === yesterday ? "Yesterday" : day.format(d);
  return `${label}, ${time.format(d)}`;
}

/** Turns http(s) links in a message into clickable links. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 underline underline-offset-2 hover:text-brand-800">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export default async function AnnouncementsPage() {
  const user = await requirePermission("announcements.view", "announcements.post");
  const canPost = user.permissions.has("announcements.post");
  const seesAll = isAdminRole(user.role);

  const [posts, unread, types] = await Promise.all([
    prisma.announcement.findMany({
      // Employees see posts for everyone and posts for one of their types; admins see all.
      where: seesAll ? {} : { OR: [{ audience: { none: {} } }, { audience: { some: { users: { some: { id: user.id } } } } }] },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        audience: { select: { name: true }, orderBy: { name: "asc" } },
        author: { select: { nickname: true, role: true, title: true, employeeTypes: { select: { name: true } } } },
      },
    }),
    prisma.notification.findMany({
      where: { userId: user.id, readAt: null, link: { startsWith: "/announcements#a-" } },
      select: { link: true },
    }),
    canPost ? prisma.employeeType.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }) : [],
  ]);
  const newIds = unread.map((n) => n.link!.slice("/announcements#a-".length));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Announcements"
        description={
          canPost
            ? "Post news and instructions for the whole team or for one group, such as bidders or callers. Only the people a post is for see it and get notified; admins see every post."
            : "News and instructions from the management team."
        }
      />

      {canPost && <Composer action={postAnnouncement} types={types} />}

      <SeenTracker initialNew={newIds} markRead={markAnnouncementsRead}>
        {posts.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Megaphone}
              title="No announcements yet"
              description={canPost ? "Your first post will show here for the whole team." : "When the management team posts something, it shows up here."}
            />
          </div>
        ) : (
          <ol className="space-y-4" data-announcements>
            {posts.map((p) => {
              const author = p.author;
              const mayDelete = canPost && (user.role === "OWNER" || p.authorId === user.id);
              return (
                <li
                  key={p.id}
                  id={`a-${p.id}`}
                  data-announcement={p.id}
                  data-important={p.important || undefined}
                  className={`card scroll-mt-24 overflow-hidden target:ring-2 target:ring-brand-500 ${p.important ? "border-l-4 border-l-amber-500" : ""}`}
                >
                  <div className="flex items-start gap-3 p-5">
                    <Avatar name={author?.nickname ?? "?"} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-slate-900">{author?.nickname ?? "Former member"}</span>
                        {author && (
                          <span className="text-xs text-slate-500">
                            {roleLabel(author.role as Role, author.employeeTypes.map((t) => t.name), author.title)}
                          </span>
                        )}
                        <span className="text-xs text-slate-400" aria-hidden>·</span>
                        <time dateTime={p.createdAt.toISOString()} className="text-xs text-slate-500">
                          {when(p.createdAt)}
                        </time>
                        {seesAll && (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
                            title="Who this post is for"
                            data-audience
                          >
                            <Users className="size-3" />
                            {p.audience.length ? p.audience.map((t) => t.name).join(", ") : "Everyone"}
                          </span>
                        )}
                        <NewTag id={p.id} />
                        {mayDelete && (
                          <span className="ml-auto">
                            <DeleteAnnouncement id={p.id} action={deleteAnnouncement} />
                          </span>
                        )}
                      </div>

                      {(p.important || p.title) && (
                        <h2 className="mt-2 flex items-start gap-2 text-base font-semibold text-slate-900">
                          {p.important && (
                            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              <TriangleAlert className="size-3.5" />
                              Important
                            </span>
                          )}
                          {p.title && <span className="min-w-0 break-words">{p.title}</span>}
                        </h2>
                      )}
                      <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-700">
                        <Linkified text={p.body} />
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </SeenTracker>
    </div>
  );
}
