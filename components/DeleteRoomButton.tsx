"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteRoomButton({ slug }: { slug: string }) {
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  const handleDelete = () => {
    startTransition(async () => {
      const res = await fetch(`/api/rooms/${slug}`, { method: "DELETE" });
      if (res.ok) {
        router.refresh();
      }
      setConfirming(false);
    });
  };

  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={handleDelete}
          disabled={isPending}
          className="px-2 py-1 rounded-lg bg-red-500 text-white text-[10px] font-medium
            hover:bg-red-600 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
        >
          {isPending ? "..." : "Delete"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="px-2 py-1 rounded-lg bg-white/90 border border-deep/[0.08] text-[10px] text-ink-muted
            hover:text-deep transition-colors cursor-pointer shadow-sm"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setConfirming(true);
      }}
      className="w-7 h-7 rounded-lg bg-white/90 backdrop-blur-sm border border-deep/[0.08] flex items-center justify-center text-ink-muted hover:text-red-500 hover:border-red-200 transition-all cursor-pointer shadow-sm"
      title="Delete board"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18" />
        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      </svg>
    </button>
  );
}
