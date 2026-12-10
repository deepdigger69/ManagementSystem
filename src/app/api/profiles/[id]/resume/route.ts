import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { profileScope } from "@/lib/profile-access";
import { readResume } from "@/lib/storage";

/** Serves a profile's resume PDF to users allowed to see that profile. */
export async function GET(request: Request, ctx: RouteContext<"/api/profiles/[id]/resume">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const profile = await prisma.profile.findFirst({
    where: { AND: [{ id }, profileScope(user)] },
    select: { resumeFile: true, resumeName: true },
  });
  if (!profile?.resumeFile) return new Response("Not found", { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readResume(profile.resumeFile);
  } catch {
    return new Response("File missing", { status: 404 });
  }

  const download = new URL(request.url).searchParams.has("download");
  const name = (profile.resumeName ?? "resume.pdf").replace(/["\\\r\n]/g, "");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
