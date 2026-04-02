"use client";

import { useState, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";

const BOARD_ADJECTIVES = [
  "Bold", "Bright", "Creative", "Fresh", "Golden",
  "Lively", "Radiant", "Swift", "Vivid", "Warm",
];

const BOARD_NOUNS = [
  "Canvas", "Sketch", "Blueprint", "Draft", "Vision",
  "Flow", "Spark", "Wave", "Orbit", "Bloom",
];

function generateBoardName(): string {
  const adj = BOARD_ADJECTIVES[Math.floor(Math.random() * BOARD_ADJECTIVES.length)];
  const noun = BOARD_NOUNS[Math.floor(Math.random() * BOARD_NOUNS.length)];
  return `${adj} ${noun}`;
}

export function CreateRoomButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleOpen = useCallback(() => {
    setName(generateBoardName());
    setOpen(true);
  }, []);

  const handleCreate = () => {
    if (!name.trim()) return;
    startTransition(async () => {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (res.ok) {
        const room = await res.json();
        router.push(`/room/${room.slug}`);
      }
    });
  };

  if (!open) {
    return (
      <button
        onClick={handleOpen}
        className="px-5 py-2.5 bg-burnt text-white rounded-xl text-sm font-medium
          hover:bg-burnt-dark transition-all duration-200
          shadow-[0_2px_12px_rgba(231,111,81,0.25)]
          hover:shadow-[0_4px_16px_rgba(231,111,81,0.35)]
          active:scale-[0.97] flex items-center gap-2 cursor-pointer"
      >
        <span className="text-base leading-none">+</span>
        New Board
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        autoFocus
        type="text"
        placeholder="Board name..."
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleCreate();
          if (e.key === "Escape") { setOpen(false); setName(""); }
        }}
        className="px-4 py-2.5 bg-white rounded-xl border border-deep/[0.08] text-sm
          outline-none focus:border-burnt focus:ring-2 focus:ring-burnt/20
          transition-all w-52"
      />
      <button
        onClick={handleCreate}
        disabled={isPending || !name.trim()}
        className="px-5 py-2.5 bg-burnt text-white rounded-xl text-sm font-medium
          hover:bg-burnt-dark transition-all duration-200 shadow-sm
          disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isPending ? "Creating..." : "Create"}
      </button>
      <button
        onClick={() => { setOpen(false); setName(""); }}
        className="px-3 py-2.5 text-sm text-ink-muted hover:text-deep transition-colors cursor-pointer"
      >
        Cancel
      </button>
    </div>
  );
}
