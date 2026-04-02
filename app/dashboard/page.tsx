import { auth, signOut } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { CreateRoomButton } from "@/components/CreateRoomButton";
import { DeleteRoomButton } from "@/components/DeleteRoomButton";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { InkoLogo, InkoWordmark } from "@/components/InkoLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/Avatar";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const rooms = await prisma.room.findMany({
    where: {
      OR: [
        { ownerId: session.user.id },
        { members: { some: { userId: session.user.id } } },
      ],
    },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { elements: true, members: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="min-h-screen gradient-sunset noise-bg">
      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-deep/[0.06] bg-white/60 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-8 py-4 flex items-center justify-between">
            <Link href="/dashboard" className="flex items-center gap-3">
              <InkoLogo size={32} />
              <InkoWordmark />
            </Link>

            <div className="flex items-center gap-4">
              <ThemeToggle />
              <div className="flex items-center gap-2.5">
                <Avatar userId={session.user.id} name={session.user.name || "U"} size={32} />
                <span className="text-sm font-medium hidden sm:inline text-deep">
                  {session.user.name}
                </span>
              </div>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button
                  type="submit"
                  className="text-sm text-ink-muted hover:text-deep transition-colors cursor-pointer"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="max-w-6xl mx-auto px-8 py-12">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1
                className="text-2xl tracking-tight text-deep"
                style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
              >
                Your Boards
              </h1>
              <p className="text-sm text-ink-secondary mt-1">
                {rooms.length} board{rooms.length !== 1 ? "s" : ""}
              </p>
            </div>
            {rooms.length > 0 && <CreateRoomButton />}
          </div>

          {rooms.length === 0 ? (
            <div className="text-center py-20">
              {/* Empty state illustration */}
              <div className="relative w-32 h-32 mx-auto mb-8">
                <div className="absolute inset-0 bg-gradient-to-br from-burnt/10 via-coral/10 to-sand/10 rounded-3xl rotate-6" />
                <div className="absolute inset-0 bg-white rounded-3xl border border-deep/[0.06] shadow-sm flex items-center justify-center">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path d="M12 19l7-7 3 3-7 7-3-3z" stroke="#e76f51" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" stroke="#f4a261" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M2 2l7.586 7.586" stroke="#e9c46a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="11" cy="11" r="2" stroke="#264653" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>

              <h2
                className="text-xl text-deep mb-2"
                style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
              >
                Your canvas awaits
              </h2>
              <p className="text-sm text-ink-secondary mb-8 max-w-sm mx-auto leading-relaxed">
                Create your first board and start sketching ideas.
                Invite teammates by sharing the board link.
              </p>
              <CreateRoomButton />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="group relative bg-white/70 backdrop-blur-sm rounded-2xl border border-deep/[0.06] overflow-hidden
                    hover:shadow-[0_4px_24px_rgba(38,70,83,0.08)] hover:border-deep/[0.1] transition-all duration-200"
                >
                  <Link href={`/room/${room.slug}`}>
                    <div className="h-36 bg-surface relative overflow-hidden">
                      <div
                        className="absolute inset-0 opacity-30"
                        style={{
                          backgroundImage: "radial-gradient(circle, #c0b090 0.6px, transparent 0.6px)",
                          backgroundSize: "16px 16px",
                        }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span
                          className="text-5xl opacity-[0.07] group-hover:opacity-[0.12] transition-opacity text-burnt"
                          style={{ fontFamily: "var(--font-hand)" }}
                        >
                          {room.name[0]?.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-sm truncate text-deep">{room.name}</h3>
                      <div className="flex items-center gap-3 mt-2 text-xs text-ink-muted">
                        <span>{room._count.elements} elements</span>
                        <span>&middot;</span>
                        <span>
                          {new Date(room.updatedAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Actions */}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                    {/* Copy link */}
                    <CopyLinkButton slug={room.slug} />
                    {/* Delete (only for owner) */}
                    {room.owner.id === session.user!.id && (
                      <DeleteRoomButton slug={room.slug} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
