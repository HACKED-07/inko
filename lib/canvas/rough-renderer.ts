import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { InkoElement, Camera, Point } from "./types";
import {
  resolveThemeFillColor,
  resolveThemeStrokeColor,
} from "./theme-colors";

type CanvasTheme = "light" | "dark";

export function createRoughCanvas(canvas: HTMLCanvasElement): RoughCanvas {
  return rough.canvas(canvas);
}

export function renderElement(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  element: InkoElement,
  camera: Camera,
  theme: CanvasTheme = "light"
) {
  if (element.isDeleted) return;

  const { x, y, width, height, type } = element;

  // Transform to screen coordinates
  const sx = (x - camera.x) * camera.zoom;
  const sy = (y - camera.y) * camera.zoom;
  const sw = width * camera.zoom;
  const sh = height * camera.zoom;

  ctx.save();
  ctx.globalAlpha = element.opacity;

  if (element.rotation !== 0) {
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    ctx.translate(cx, cy);
    ctx.rotate(element.rotation);
    ctx.translate(-cx, -cy);
  }

  const roughOptions = {
    stroke: resolveThemeStrokeColor(element.strokeColor, theme),
    fill:
      element.fillColor === "transparent"
        ? undefined
        : resolveThemeFillColor(element.fillColor, theme),
    fillStyle: "hachure" as const,
    strokeWidth: element.strokeWidth * camera.zoom,
    roughness: element.roughness,
    seed: hashCode(element.id),
  };

  switch (type) {
    case "rectangle":
      rc.rectangle(sx, sy, sw, sh, roughOptions);
      break;

    case "ellipse":
      rc.ellipse(sx + sw / 2, sy + sh / 2, sw, sh, roughOptions);
      break;

    case "diamond": {
      const mx = sx + sw / 2;
      const my = sy + sh / 2;
      rc.polygon(
        [
          [mx, sy],
          [sx + sw, my],
          [mx, sy + sh],
          [sx, my],
        ],
        roughOptions
      );
      break;
    }

    case "line":
    case "arrow": {
      if (element.points && element.points.length >= 2) {
        const scaledPoints: [number, number][] = element.points.map((p) => [
          (p.x + element.x - camera.x) * camera.zoom,
          (p.y + element.y - camera.y) * camera.zoom,
        ]);
        rc.linearPath(scaledPoints, roughOptions);

        // Draw arrowhead for arrow type
        if (type === "arrow" && scaledPoints.length >= 2) {
          const last = scaledPoints[scaledPoints.length - 1];
          const prev = scaledPoints[scaledPoints.length - 2];
          drawArrowhead(rc, prev, last, roughOptions);
        }
      } else {
        rc.line(sx, sy, sx + sw, sy + sh, roughOptions);
        if (type === "arrow") {
          drawArrowhead(
            rc,
            [sx, sy],
            [sx + sw, sy + sh],
            roughOptions
          );
        }
      }
      break;
    }

    case "freedraw": {
      if (element.points && element.points.length > 1) {
        const scaledPoints: [number, number][] = element.points.map((p) => [
          (p.x + element.x - camera.x) * camera.zoom,
          (p.y + element.y - camera.y) * camera.zoom,
        ]);

        // Use rough curve for hand-drawn feel
        rc.curve(scaledPoints, {
          ...roughOptions,
          roughness: 0.2,
          strokeWidth: element.strokeWidth * camera.zoom,
        });
      }
      break;
    }

    case "text": {
      if (element.text) {
        const fontScale = camera.zoom;
        const size = element.fontSize * fontScale;
        const family =
          element.fontFamily === "hand"
            ? "'Caveat', cursive"
            : element.fontFamily === "code"
            ? "'JetBrains Mono', monospace"
            : "'Inter', sans-serif";

        ctx.font = `${size}px ${family}`;
        ctx.fillStyle = resolveThemeStrokeColor(element.strokeColor, theme);
        ctx.textBaseline = "top";

        const lines = wrapTextLines(
          ctx,
          element.text,
          Math.max(element.width * camera.zoom, size * 3)
        );
        lines.forEach((line, i) => {
          ctx.fillText(line, sx, sy + i * size * 1.2);
        });
      }
      break;
    }
  }

  ctx.restore();
}

function drawArrowhead(
  rc: RoughCanvas,
  from: [number, number] | number[],
  to: [number, number] | number[],
  options: Record<string, unknown>
) {
  const angle = Math.atan2(
    (to[1] as number) - (from[1] as number),
    (to[0] as number) - (from[0] as number)
  );
  const headLen = 16;
  const a1: [number, number] = [
    (to[0] as number) - headLen * Math.cos(angle - Math.PI / 6),
    (to[1] as number) - headLen * Math.sin(angle - Math.PI / 6),
  ];
  const a2: [number, number] = [
    (to[0] as number) - headLen * Math.cos(angle + Math.PI / 6),
    (to[1] as number) - headLen * Math.sin(angle + Math.PI / 6),
  ];
  rc.line(to[0] as number, to[1] as number, a1[0], a1[1], options as never);
  rc.line(to[0] as number, to[1] as number, a2[0], a2[1], options as never);
}

export function renderSelectionBox(
  ctx: CanvasRenderingContext2D,
  element: InkoElement,
  camera: Camera,
  theme: CanvasTheme = "light"
) {
  if (element.type === "line" || element.type === "arrow") {
    const endpoints = getLinearEndpoints(element);
    if (endpoints) {
      const startX = (endpoints.start.x - camera.x) * camera.zoom;
      const startY = (endpoints.start.y - camera.y) * camera.zoom;
      const endX = (endpoints.end.x - camera.x) * camera.zoom;
      const endY = (endpoints.end.y - camera.y) * camera.zoom;
      const handleRadius = 6;

      ctx.save();
      ctx.strokeStyle = "#e76f51";
      ctx.fillStyle = theme === "dark" ? "#131a20" : "#ffffff";
      ctx.lineWidth = 2;
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      [startX, endX].forEach((x, index) => {
        const y = index === 0 ? startY : endY;
        ctx.beginPath();
        ctx.arc(x, y, handleRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      ctx.restore();
      return;
    }
  }

  const bounds = getElementBounds(element);
  const x1 = (bounds.minX - camera.x) * camera.zoom;
  const y1 = (bounds.minY - camera.y) * camera.zoom;
  const x2 = (bounds.maxX - camera.x) * camera.zoom;
  const y2 = (bounds.maxY - camera.y) * camera.zoom;
  // Normalize so sx,sy is top-left
  const sx = Math.min(x1, x2);
  const sy = Math.min(y1, y2);
  const sw = Math.abs(x2 - x1);
  const sh = Math.abs(y2 - y1);
  const padding = 6;

  ctx.save();

  if (element.rotation !== 0) {
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    ctx.translate(cx, cy);
    ctx.rotate(element.rotation);
    ctx.translate(-cx, -cy);
  }

  ctx.strokeStyle = "#e76f51";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  ctx.strokeRect(
    sx - padding,
    sy - padding,
    sw + padding * 2,
    sh + padding * 2
  );

  // Draw handles
  const handleSize = 8;
  const handles = [
    [sx - padding, sy - padding],
    [sx + sw / 2, sy - padding],
    [sx + sw + padding, sy - padding],
    [sx + sw + padding, sy + sh / 2],
    [sx + sw + padding, sy + sh + padding],
    [sx + sw / 2, sy + sh + padding],
    [sx - padding, sy + sh + padding],
    [sx - padding, sy + sh / 2],
  ];

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e76f51";
  ctx.lineWidth = 1.5;
  handles.forEach(([hx, hy]) => {
    ctx.fillRect(
      hx - handleSize / 2,
      hy - handleSize / 2,
      handleSize,
      handleSize
    );
    ctx.strokeRect(
      hx - handleSize / 2,
      hy - handleSize / 2,
      handleSize,
      handleSize
    );
  });

  ctx.restore();
}

export function getLinearEndpoints(element: InkoElement) {
  if (element.type !== "line" && element.type !== "arrow") {
    return null;
  }

  if (element.points && element.points.length >= 2) {
    const first = element.points[0];
    const last = element.points[element.points.length - 1];

    return {
      start: {
        x: element.x + first.x,
        y: element.y + first.y,
      },
      end: {
        x: element.x + last.x,
        y: element.y + last.y,
      },
    };
  }

  return {
    start: { x: element.x, y: element.y },
    end: {
      x: element.x + element.width,
      y: element.y + element.height,
    },
  };
}

export function renderGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number,
  theme: CanvasTheme = "light"
) {
  const gridSize = 20;
  const scaledGrid = gridSize * camera.zoom;

  if (scaledGrid < 8) return; // Don't render if too zoomed out

  const offsetX = (-camera.x * camera.zoom) % scaledGrid;
  const offsetY = (-camera.y * camera.zoom) % scaledGrid;

  ctx.save();
  ctx.strokeStyle =
    theme === "dark" ? "rgba(232, 224, 212, 0.08)" : "rgba(0, 0, 0, 0.05)";
  ctx.lineWidth = 1;

  for (let x = offsetX; x < canvasWidth; x += scaledGrid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasHeight);
    ctx.stroke();
  }

  for (let y = offsetY; y < canvasHeight; y += scaledGrid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvasWidth, y);
    ctx.stroke();
  }

  ctx.restore();
}

export function getElementBounds(element: InkoElement) {
  const { x, y, width, height, type } = element;

  if (
    (type === "freedraw" ||
      ((type === "line" || type === "arrow") && element.points)) &&
    element.points?.length
  ) {
    const worldPoints = element.points.map((point) => ({
      x: point.x + x,
      y: point.y + y,
    }));
    const xs = worldPoints.map((point) => point.x);
    const ys = worldPoints.map((point) => point.y);

    return {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }

  return {
    minX: Math.min(x, x + width),
    minY: Math.min(y, y + height),
    maxX: Math.max(x, x + width),
    maxY: Math.max(y, y + height),
  };
}

export function hitTest(
  element: InkoElement,
  point: Point,
  threshold = 8
): boolean {
  if (element.isDeleted) return false;

  const { x, y, width, height, type } = element;

  if (type === "freedraw" && element.points) {
    for (let i = 0; i < element.points.length - 1; i++) {
      const p1 = {
        x: element.points[i].x + x,
        y: element.points[i].y + y,
      };
      const p2 = {
        x: element.points[i + 1].x + x,
        y: element.points[i + 1].y + y,
      };
      if (distToSegment(point, p1, p2) <= threshold + element.strokeWidth) {
        return true;
      }
    }
    return false;
  }

  if (type === "line" || type === "arrow") {
    if (element.points && element.points.length >= 2) {
      for (let i = 0; i < element.points.length - 1; i++) {
        const p1 = {
          x: element.points[i].x + x,
          y: element.points[i].y + y,
        };
        const p2 = {
          x: element.points[i + 1].x + x,
          y: element.points[i + 1].y + y,
        };
        if (distToSegment(point, p1, p2) <= threshold + element.strokeWidth) {
          return true;
        }
      }
      return false;
    }
    return (
      distToSegment(point, { x, y }, { x: x + width, y: y + height }) <=
      threshold + element.strokeWidth
    );
  }

  const bounds = getElementBounds(element);
  const pad = threshold + element.strokeWidth;

  // For text with minimal dimensions, use a generous hit area
  if (type === "text") {
    const textW = Math.max(bounds.maxX - bounds.minX, 100);
    const textH = Math.max(bounds.maxY - bounds.minY, element.fontSize * 1.5);
    return (
      point.x >= bounds.minX - pad &&
      point.x <= bounds.minX + textW + pad &&
      point.y >= bounds.minY - pad &&
      point.y <= bounds.minY + textH + pad
    );
  }

  if (type === "rectangle") {
    return (
      point.x >= bounds.minX - pad &&
      point.x <= bounds.maxX + pad &&
      point.y >= bounds.minY - pad &&
      point.y <= bounds.maxY + pad
    );
  }

  if (type === "ellipse") {
    const rx = Math.max((bounds.maxX - bounds.minX) / 2, 1);
    const ry = Math.max((bounds.maxY - bounds.minY) / 2, 1);
    const cx = bounds.minX + rx;
    const cy = bounds.minY + ry;
    const nx = (point.x - cx) / (rx + pad);
    const ny = (point.y - cy) / (ry + pad);
    return nx * nx + ny * ny <= 1;
  }

  if (type === "diamond") {
    const halfW = Math.max((bounds.maxX - bounds.minX) / 2, 1);
    const halfH = Math.max((bounds.maxY - bounds.minY) / 2, 1);
    const cx = bounds.minX + halfW;
    const cy = bounds.minY + halfH;
    const nx = Math.abs(point.x - cx) / (halfW + pad);
    const ny = Math.abs(point.y - cy) / (halfH + pad);
    return nx + ny <= 1;
  }

  return false;
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((p.x - a.x) ** 2 + (p.y - a.y) ** 2);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return Math.sqrt((p.x - proj.x) ** 2 + (p.y - proj.y) ** 2);
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
) {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  paragraphs.forEach((paragraph) => {
    if (paragraph.length === 0) {
      lines.push("");
      return;
    }

    const words = paragraph.split(/\s+/).filter(Boolean);
    let currentLine = "";

    words.forEach((word) => {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        return;
      }

      if (currentLine) {
        lines.push(currentLine);
      }

      if (ctx.measureText(word).width <= maxWidth) {
        currentLine = word;
        return;
      }

      let segment = "";
      for (const char of word) {
        const nextSegment = `${segment}${char}`;
        if (segment && ctx.measureText(nextSegment).width > maxWidth) {
          lines.push(segment);
          segment = char;
        } else {
          segment = nextSegment;
        }
      }
      currentLine = segment;
    });

    lines.push(currentLine);
  });

  return lines.length > 0 ? lines : [""];
}
