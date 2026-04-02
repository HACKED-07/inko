"use client";

import type { AppState } from "@/lib/canvas/types";
import {
  FILL_COLOR_TOKENS,
  STROKE_COLOR_TOKENS,
  resolveThemeFillColor,
  resolveThemeStrokeColor,
} from "@/lib/canvas/theme-colors";

const STROKE_WIDTHS = [1, 2, 3, 5];
const ROUGHNESS_LEVELS = [0, 1, 2];
const FONT_SIZES = [16, 20, 28, 36];

interface StylePanelProps {
  appState: AppState;
  isDarkMode?: boolean;
  showFillControls?: boolean;
  showTextControls?: boolean;
  onChange: (changes: Partial<AppState>) => void;
}

export function StylePanel({
  appState,
  isDarkMode = false,
  showFillControls = true,
  showTextControls = false,
  onChange,
}: StylePanelProps) {
  const theme = isDarkMode ? "dark" : "light";

  return (
    <div className="absolute bottom-20 left-1/2 z-30 w-[min(calc(100vw-1.5rem),22rem)] -translate-x-1/2 sm:top-20 sm:bottom-auto sm:left-4 sm:w-52 sm:translate-x-0">
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-[0_2px_20px_rgba(38,70,83,0.08)] border border-deep/[0.06] p-4 space-y-4">
        {showTextControls && (
          <div>
            <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
              Font Size
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {FONT_SIZES.map((size) => (
                <button
                  key={size}
                  onClick={() => onChange({ fontSize: size })}
                  className={`h-8 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
                    appState.fontSize === size
                      ? "bg-burnt/10 text-burnt"
                      : "bg-deep/[0.03] text-deep-faint hover:bg-deep/[0.06]"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stroke Color */}
        <div>
          <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
            Stroke
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STROKE_COLOR_TOKENS.map((c) => (
              <button
                key={c}
                onClick={() => onChange({ strokeColor: c })}
                className={`w-6 h-6 rounded-lg border-2 transition-transform cursor-pointer ${
                  appState.strokeColor === c
                    ? "border-burnt scale-110"
                    : "border-transparent hover:scale-105"
                }`}
                style={{ backgroundColor: resolveThemeStrokeColor(c, theme) }}
              />
            ))}
          </div>
        </div>

        {/* Fill Color */}
        {showFillControls && (
          <div>
            <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
              Fill
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FILL_COLOR_TOKENS.map((c) => (
                <button
                  key={c}
                  onClick={() => onChange({ fillColor: c })}
                  className={`w-6 h-6 rounded-lg border-2 transition-transform cursor-pointer ${
                    appState.fillColor === c
                      ? "border-burnt scale-110"
                      : "border-transparent hover:scale-105"
                  } ${c === "transparent" ? "bg-white" : ""}`}
                  style={
                    c === "transparent"
                      ? {
                          backgroundImage:
                            "linear-gradient(45deg, #eee 25%, transparent 25%, transparent 75%, #eee 75%), linear-gradient(45deg, #eee 25%, transparent 25%, transparent 75%, #eee 75%)",
                          backgroundSize: "8px 8px",
                          backgroundPosition: "0 0, 4px 4px",
                        }
                      : { backgroundColor: resolveThemeFillColor(c, theme) }
                  }
                />
              ))}
            </div>
          </div>
        )}

        {/* Stroke Width */}
        <div>
          <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
            Stroke Width
          </p>
          <div className="flex gap-1.5">
            {STROKE_WIDTHS.map((w) => (
              <button
                key={w}
                onClick={() => onChange({ strokeWidth: w })}
                className={`flex-1 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                  appState.strokeWidth === w
                    ? "bg-burnt/10 text-burnt"
                    : "bg-deep/[0.03] text-deep-faint hover:bg-deep/[0.06]"
                }`}
              >
                <div
                  className="bg-current rounded-full"
                  style={{
                    width: Math.min(w * 4, 20),
                    height: Math.min(w * 2, 6),
                  }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Roughness */}
        <div>
          <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
            Roughness
          </p>
          <div className="flex gap-1.5">
            {ROUGHNESS_LEVELS.map((r) => (
              <button
                key={r}
                onClick={() => onChange({ roughness: r })}
                className={`flex-1 h-8 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
                  appState.roughness === r
                    ? "bg-burnt/10 text-burnt"
                    : "bg-deep/[0.03] text-deep-faint hover:bg-deep/[0.06]"
                }`}
              >
                {r === 0 ? "Sharp" : r === 1 ? "Sketch" : "Rough"}
              </button>
            ))}
          </div>
        </div>

        {/* Opacity */}
        <div>
          <p className="text-[10px] uppercase tracking-widest text-ink-muted font-medium mb-2">
            Opacity
          </p>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.1"
            value={appState.opacity}
            onChange={(e) => onChange({ opacity: parseFloat(e.target.value) })}
            className="w-full h-1.5 rounded-full bg-deep/10 appearance-none cursor-pointer
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-burnt [&::-webkit-slider-thumb]:shadow-md"
          />
        </div>
      </div>
    </div>
  );
}
