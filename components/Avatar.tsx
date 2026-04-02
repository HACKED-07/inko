"use client";

/**
 * Deterministic avatar generated from user ID.
 * Creates a unique geometric pattern — no Google profile pic dependency.
 */

const PALETTE = [
  ["#e76f51", "#f4a261"],
  ["#264653", "#2a9d8f"],
  ["#e9c46a", "#e76f51"],
  ["#2a9d8f", "#264653"],
  ["#f4a261", "#e9c46a"],
  ["#d45d3c", "#f4a261"],
  ["#3d8b80", "#e9c46a"],
  ["#264653", "#e76f51"],
];

function hashStr(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

interface AvatarProps {
  userId: string;
  name: string;
  size?: number;
  className?: string;
}

export function Avatar({ userId, name, size = 32, className = "" }: AvatarProps) {
  const h = hashStr(userId);
  const colors = PALETTE[h % PALETTE.length];
  const bg = colors[0];
  const fg = colors[1];

  // Generate 3x3 symmetric pattern (mirrored left-right = 5 columns effective 3)
  const cells: boolean[] = [];
  for (let i = 0; i < 6; i++) {
    cells.push(((h >> (i + 3)) & 1) === 1);
  }

  // Mirror to make a 3x4 symmetric grid
  // Layout: 3 rows x 3 cols, mirrored to 3 rows x 5 cols
  const grid: boolean[][] = [];
  for (let row = 0; row < 3; row++) {
    const left = [cells[row * 2], cells[row * 2 + 1]];
    // 5 columns: mirror
    grid.push([left[0], left[1], true, left[1], left[0]]);
  }

  const cellSize = size / 7;
  const offsetX = cellSize;
  const offsetY = cellSize * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      style={{ borderRadius: size * 0.3 }}
    >
      <rect width={size} height={size} rx={size * 0.3} fill={bg} />
      {grid.map((row, ry) =>
        row.map((filled, cx) =>
          filled ? (
            <rect
              key={`${ry}-${cx}`}
              x={offsetX + cx * cellSize}
              y={offsetY + ry * cellSize}
              width={cellSize}
              height={cellSize}
              rx={cellSize * 0.15}
              fill={fg}
              opacity={0.9}
            />
          ) : null
        )
      )}
      {/* Initial letter */}
      <text
        x={size / 2}
        y={size / 2 + 1}
        textAnchor="middle"
        dominantBaseline="central"
        fill="white"
        fontSize={size * 0.38}
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        {name?.[0]?.toUpperCase() || "?"}
      </text>
    </svg>
  );
}
