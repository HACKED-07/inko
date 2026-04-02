"use client";

interface ZoomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

export function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset }: ZoomControlsProps) {
  return (
    <div className="absolute right-3 top-16 z-30 sm:bottom-4 sm:left-4 sm:right-auto sm:top-auto">
      <div className="flex items-center gap-0.5 bg-white/90 backdrop-blur-xl rounded-xl shadow-[0_2px_20px_rgba(38,70,83,0.08)] border border-deep/[0.06] px-1 py-1">
        <button
          onClick={onZoomOut}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-deep-faint transition-colors hover:bg-deep/[0.04] hover:text-deep cursor-pointer"
        >
          −
        </button>
        <button
          onClick={onReset}
          className="flex h-8 min-w-[44px] items-center justify-center rounded-lg px-2 text-[11px] font-mono text-deep-faint transition-colors hover:bg-deep/[0.04] hover:text-deep cursor-pointer"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={onZoomIn}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-deep-faint transition-colors hover:bg-deep/[0.04] hover:text-deep cursor-pointer"
        >
          +
        </button>
      </div>
    </div>
  );
}
