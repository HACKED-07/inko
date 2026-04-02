"use client";

import { Avatar } from "./Avatar";

interface User {
  id: string;
  name: string;
  color: string;
  socketId: string;
}

interface UserAvatarsProps {
  users: User[];
  currentUser: { id: string; name: string; color: string };
  connected: boolean;
  latencyMs: number | null;
  latencyMode: "sync" | "server" | null;
}

export function UserAvatars({
  users,
  currentUser,
  connected,
  latencyMs,
  latencyMode,
}: UserAvatarsProps) {
  const otherUsers = users.filter((u) => u.id !== currentUser.id);

  return (
    <div className="absolute left-3 right-3 top-3 z-30 flex items-start justify-between gap-2 sm:left-auto sm:top-4 sm:right-4 sm:justify-end">
      {/* Connection indicator */}
      <div className="flex items-center gap-2 rounded-full border border-deep/[0.06] bg-white/90 px-2.5 py-1 backdrop-blur-xl dark:border-white/10 dark:bg-[#1a2128]/90">
        <div
          className={`h-2 w-2 rounded-full transition-colors ${
            connected ? "bg-emerald-400" : "bg-red-400"
          }`}
          title={connected ? "Connected" : "Disconnected"}
        />
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
          {latencyMs === null
            ? connected
              ? "warming up"
              : "offline"
            : `${latencyMode === "sync" ? "sync" : "server"} ${latencyMs}ms`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {/* Other users */}
        <div className="flex -space-x-2">
          {otherUsers.slice(0, 5).map((user) => (
            <div key={user.socketId} className="relative" title={user.name}>
              <Avatar
                userId={user.id}
                name={user.name}
                size={28}
                className="border-2 border-white shadow-sm dark:border-[#1a2128]"
              />
            </div>
          ))}
          {otherUsers.length > 5 && (
            <div className="flex h-7 w-7 items-center justify-center rounded-[10px] border-2 border-white bg-deep-faint text-[10px] font-bold text-white shadow-sm dark:border-[#1a2128]">
              +{otherUsers.length - 5}
            </div>
          )}
        </div>

        {/* Current user */}
        <div className="shrink-0" title={`${currentUser.name} (you)`}>
          <Avatar
            userId={currentUser.id}
            name={currentUser.name}
            size={28}
            className="border-2 border-white shadow-sm dark:border-[#1a2128]"
            // style borderColor handled by Avatar's internal bg
          />
        </div>
      </div>
    </div>
  );
}
