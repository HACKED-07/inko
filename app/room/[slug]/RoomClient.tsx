"use client";

import { useState } from "react";
import Link from "next/link";
import { Canvas } from "@/components/Canvas";
import { InkoLogo } from "@/components/InkoLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { InkoElement } from "@/lib/canvas/types";

interface RoomClientProps {
  roomId: string;
  roomName: string;
  roomSlug: string;
  user: { id: string; name: string; color: string };
  initialElements: InkoElement[];
}

export function RoomClient({
  roomId,
  roomName,
  roomSlug,
  user,
  initialElements,
}: RoomClientProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/room/${roomSlug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {/* Room header bar */}
      <div className="h-11 shrink-0 z-40 flex items-center justify-between gap-2 border-b border-deep/[0.06] bg-white/80 px-3 sm:px-4 backdrop-blur-xl dark:border-white/10 dark:bg-[#1a2128]/90">
        <div className="min-w-0 flex items-center gap-2 sm:gap-3">
          <Link
            href="/dashboard"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-deep/[0.04] hover:text-deep"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <InkoLogo size={20} />
            <span className="max-w-[120px] truncate text-sm font-medium text-deep sm:max-w-[200px]">
              {roomName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {/* Share / invite button */}
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 rounded-lg bg-burnt/10 px-2 py-1.5 text-xs font-medium text-burnt sm:px-3
              hover:bg-burnt/15 transition-colors cursor-pointer"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <span className="hidden sm:inline">{copied ? "Copied!" : "Share"}</span>
          </button>

          {/* Shortcuts hint */}
          <div className="hidden sm:flex items-center gap-2 text-[10px] text-ink-muted">
            <kbd className="px-1.5 py-0.5 rounded bg-deep/[0.04] font-mono">V</kbd>
            <span>Select</span>
            <span className="mx-0.5">&middot;</span>
            <kbd className="px-1.5 py-0.5 rounded bg-deep/[0.04] font-mono">R</kbd>
            <span>Rect</span>
            <span className="mx-0.5">&middot;</span>
            <kbd className="px-1.5 py-0.5 rounded bg-deep/[0.04] font-mono">P</kbd>
            <span>Draw</span>
          </div>
        </div>
      </div>

      {/* Canvas area */}
      <div className="flex-1 relative">
        <Canvas
          roomId={roomId}
          roomSlug={roomSlug}
          initialElements={initialElements}
          user={user}
        />
      </div>
    </div>
  );
}
