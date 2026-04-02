"use client";

import type { CursorPosition, Camera } from "@/lib/canvas/types";

interface CursorsProps {
  cursors: Map<string, CursorPosition>;
  camera: Camera;
}

export function Cursors({ cursors, camera }: CursorsProps) {
  return (
    <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
      {Array.from(cursors.values()).map((cursor) => {
        const sx = (cursor.x - camera.x) * camera.zoom;
        const sy = (cursor.y - camera.y) * camera.zoom;

        return (
          <div
            key={cursor.socketId}
            className="absolute will-change-transform"
            style={{
              transform: `translate3d(${sx}px, ${sy}px, 0)`,
            }}
          >
            {/* Cursor arrow SVG */}
            <svg
              width="16"
              height="22"
              viewBox="0 0 16 22"
              fill="none"
              style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.2))" }}
            >
              <path
                d="M0.5 0.5L15.5 12.5L8 13.5L5 21L0.5 0.5Z"
                fill={cursor.user.color}
                stroke="white"
                strokeWidth="1"
              />
            </svg>
            {/* Name badge */}
            <div
              className="absolute left-4 top-4 px-2 py-0.5 rounded-full text-[11px] font-medium text-white whitespace-nowrap shadow-sm"
              style={{ backgroundColor: cursor.user.color }}
            >
              {cursor.user.name?.split(" ")[0] || "Anonymous"}
            </div>
          </div>
        );
      })}
    </div>
  );
}
