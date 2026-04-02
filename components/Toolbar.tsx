"use client";

import type { Tool } from "@/lib/canvas/types";

const TOOLS: { tool: Tool; icon: string; label: string; shortcut: string }[] = [
  { tool: "select", icon: "↖", label: "Select", shortcut: "V" },
  { tool: "pan", icon: "✋", label: "Pan", shortcut: "H" },
  { tool: "rectangle", icon: "□", label: "Rectangle", shortcut: "R" },
  { tool: "ellipse", icon: "○", label: "Ellipse", shortcut: "O" },
  { tool: "diamond", icon: "◇", label: "Diamond", shortcut: "D" },
  { tool: "line", icon: "╱", label: "Line", shortcut: "L" },
  { tool: "arrow", icon: "→", label: "Arrow", shortcut: "A" },
  { tool: "freedraw", icon: "✎", label: "Draw", shortcut: "P" },
  { tool: "text", icon: "T", label: "Text", shortcut: "T" },
  { tool: "eraser", icon: "⌫", label: "Eraser", shortcut: "E" },
];

interface ToolbarProps {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
}

export function Toolbar({ tool, onToolChange }: ToolbarProps) {
  return (
    <div className="absolute bottom-3 left-1/2 z-30 w-[min(calc(100vw-1rem),34rem)] -translate-x-1/2 sm:top-4 sm:bottom-auto sm:w-auto">
      <div className="hide-scrollbar flex items-center gap-0.5 overflow-x-auto bg-white/90 backdrop-blur-xl rounded-2xl shadow-[0_2px_20px_rgba(38,70,83,0.08)] border border-deep/[0.06] px-2 py-1.5">
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            onClick={() => onToolChange(t.tool)}
            title={`${t.label} (${t.shortcut})`}
            className={`
              relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm
              transition-all duration-150 ease-out cursor-pointer
              ${
                tool === t.tool
                  ? "bg-burnt/10 text-burnt shadow-sm"
                  : "text-deep-faint hover:bg-deep/[0.04] hover:text-deep"
              }
            `}
          >
            <span className="text-base leading-none">{t.icon}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
