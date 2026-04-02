"use client";

import {
  useRef,
  useEffect,
  useCallback,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { v4 as uuid } from "uuid";
import {
  createRoughCanvas,
  getLinearEndpoints,
  renderElement,
  renderSelectionBox,
  renderGrid,
  hitTest,
  getElementBounds,
  History,
} from "@/lib/canvas";
import type {
  InkoElement,
  Camera,
  AppState,
  Point,
  Tool,
  CursorPosition,
  PresenceUser,
} from "@/lib/canvas/types";
import { DEFAULT_STATE } from "@/lib/canvas/types";
import { resolveThemeStrokeColor } from "@/lib/canvas/theme-colors";
import { useSocket } from "@/hooks/useSocket";
import { Toolbar } from "./Toolbar";
import { StylePanel } from "./StylePanel";
import { Cursors } from "./Cursors";
import { UserAvatars } from "./UserAvatars";
import { ZoomControls } from "./ZoomControls";

type ResizeHandle =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "start"
  | "end";

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface DrawingProgressEvent {
  socketId: string;
  mode: "preview" | "clear";
  elements?: InkoElement[];
}

const SELECTION_PADDING = 6;
const HANDLE_SIZE = 10;
const MIN_ELEMENT_SIZE = 12;
const MIN_TEXT_WIDTH = 120;
const DEFAULT_TEXT_WIDTH = 220;
const FILLABLE_TYPES = new Set<InkoElement["type"]>([
  "rectangle",
  "ellipse",
  "diamond",
]);
const RESIZE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
  start: "crosshair",
  end: "crosshair",
};

function estimateWrappedLineCount(text: string, width: number, fontSize: number) {
  const paragraphs = (text.length > 0 ? text : " ").split("\n");
  const charsPerLine = Math.max(1, Math.floor(width / Math.max(fontSize * 0.58, 1)));
  let lineCount = 0;

  paragraphs.forEach((paragraph) => {
    if (!paragraph) {
      lineCount += 1;
      return;
    }

    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lineCount += 1;
      return;
    }

    let currentLength = 0;

    words.forEach((word) => {
      const wordLength = word.length;
      if (currentLength === 0) {
        currentLength = wordLength;
        return;
      }

      if (currentLength + 1 + wordLength <= charsPerLine) {
        currentLength += 1 + wordLength;
      } else {
        lineCount += Math.max(1, Math.ceil(currentLength / charsPerLine));
        currentLength = wordLength;
      }
    });

    lineCount += Math.max(1, Math.ceil(currentLength / charsPerLine));
  });

  return Math.max(1, lineCount);
}

function measureTextBounds(text: string, fontSize: number, width: number) {
  const resolvedWidth = Math.max(width, MIN_TEXT_WIDTH);
  const lineCount = estimateWrappedLineCount(text, resolvedWidth, fontSize);
  return {
    width: resolvedWidth,
    height: Math.max(fontSize * 1.35, lineCount * fontSize * 1.35),
  };
}

function withMeasuredText(
  element: InkoElement,
  text: string,
  fontSize = element.fontSize,
  width = element.width || DEFAULT_TEXT_WIDTH
) {
  const size = measureTextBounds(text, fontSize, width);

  return {
    ...element,
    text,
    fontSize,
    width: size.width,
    height: size.height,
  };
}

function mergeElements(previous: InkoElement[], incoming: InkoElement[]) {
  const map = new Map(previous.map((element) => [element.id, element]));

  incoming.forEach((element) => {
    const existing = map.get(element.id);
    if (!existing || element.version >= existing.version || (element.isDeleted && !existing.isDeleted)) {
      map.set(element.id, { ...existing, ...element });
    }
  });

  return Array.from(map.values());
}

function hasElementChanged(previous: InkoElement, next: InkoElement) {
  return JSON.stringify(previous) !== JSON.stringify(next);
}

function clampBounds(bounds: Bounds, handle: ResizeHandle) {
  const next = { ...bounds };

  if (next.maxX - next.minX < MIN_ELEMENT_SIZE) {
    if (handle.includes("w")) next.minX = next.maxX - MIN_ELEMENT_SIZE;
    else next.maxX = next.minX + MIN_ELEMENT_SIZE;
  }

  if (next.maxY - next.minY < MIN_ELEMENT_SIZE) {
    if (handle.includes("n")) next.minY = next.maxY - MIN_ELEMENT_SIZE;
    else next.maxY = next.minY + MIN_ELEMENT_SIZE;
  }

  return next;
}

function mapPointBetweenBounds(point: Point, originalBounds: Bounds, nextBounds: Bounds): Point {
  const width = originalBounds.maxX - originalBounds.minX;
  const height = originalBounds.maxY - originalBounds.minY;

  const tx = width === 0 ? 0.5 : (point.x - originalBounds.minX) / width;
  const ty = height === 0 ? 0.5 : (point.y - originalBounds.minY) / height;

  return {
    x: nextBounds.minX + tx * (nextBounds.maxX - nextBounds.minX),
    y: nextBounds.minY + ty * (nextBounds.maxY - nextBounds.minY),
  };
}

function supportsFill(element: InkoElement) {
  return FILLABLE_TYPES.has(element.type);
}

function isEndpointHandle(handle: ResizeHandle): handle is "start" | "end" {
  return handle === "start" || handle === "end";
}

function resizeLinearElementToPoint(
  element: InkoElement,
  handle: "start" | "end",
  world: Point
): InkoElement {
  const endpoints = getLinearEndpoints(element);
  if (!endpoints) {
    return element;
  }

  const start = handle === "start" ? world : endpoints.start;
  const end = handle === "end" ? world : endpoints.end;

  if (element.points && element.points.length >= 2) {
    const worldPoints = element.points.map((point) => ({
      x: point.x + element.x,
      y: point.y + element.y,
    }));

    if (handle === "start") {
      worldPoints[0] = start;
    } else {
      worldPoints[worldPoints.length - 1] = end;
    }

    const xs = worldPoints.map((point) => point.x);
    const ys = worldPoints.map((point) => point.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);

    return {
      ...element,
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      points: worldPoints.map((point) => ({
        x: point.x - minX,
        y: point.y - minY,
      })),
      version: element.version + 1,
    };
  }

  return {
    ...element,
    x: start.x,
    y: start.y,
    width: end.x - start.x,
    height: end.y - start.y,
    version: element.version + 1,
  };
}

function resizeElementToBounds(
  element: InkoElement,
  originalBounds: Bounds,
  nextBounds: Bounds
): InkoElement {
  if (element.type === "text") {
    const nextWidth = Math.max(nextBounds.maxX - nextBounds.minX, MIN_TEXT_WIDTH);
    const measured = withMeasuredText(
      element,
      element.text || "",
      element.fontSize,
      nextWidth
    );

    return {
      ...measured,
      x: nextBounds.minX,
      y: nextBounds.minY,
      height: Math.max(measured.height, nextBounds.maxY - nextBounds.minY),
      version: element.version + 1,
    };
  }

  if (element.type === "freedraw" || ((element.type === "line" || element.type === "arrow") && element.points)) {
    const worldPoints = (element.points || []).map((point) => ({
      x: point.x + element.x,
      y: point.y + element.y,
    }));
    const scaledPoints = worldPoints.map((point) =>
      mapPointBetweenBounds(point, originalBounds, nextBounds)
    );

    const xs = scaledPoints.map((point) => point.x);
    const ys = scaledPoints.map((point) => point.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);

    return {
      ...element,
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      points: scaledPoints.map((point) => ({
        x: point.x - minX,
        y: point.y - minY,
      })),
      version: element.version + 1,
    };
  }

  if (element.type === "line" || element.type === "arrow") {
    const start = mapPointBetweenBounds(
      { x: element.x, y: element.y },
      originalBounds,
      nextBounds
    );
    const end = mapPointBetweenBounds(
      { x: element.x + element.width, y: element.y + element.height },
      originalBounds,
      nextBounds
    );

    return {
      ...element,
      x: start.x,
      y: start.y,
      width: end.x - start.x,
      height: end.y - start.y,
      version: element.version + 1,
    };
  }

  return {
    ...element,
    x: nextBounds.minX,
    y: nextBounds.minY,
    width: nextBounds.maxX - nextBounds.minX,
    height: nextBounds.maxY - nextBounds.minY,
    version: element.version + 1,
  };
}

interface CanvasProps {
  roomId: string;
  roomSlug: string;
  initialElements: InkoElement[];
  user: PresenceUser;
}

export function Canvas({ roomId, roomSlug, initialElements, user }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const textEditorFrameRef = useRef<number | null>(null);
  const historyRef = useRef(new History());
  const rafRef = useRef<number>(0);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dragSnapshotRef = useRef<InkoElement[]>([]);
  const textCommitModeRef = useRef<"commit" | "cancel">("commit");
  const textValueRef = useRef("");
  const activePointerIdRef = useRef<number | null>(null);

  const [elements, setElements] = useState<InkoElement[]>(initialElements);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [appState, setAppState] = useState<AppState>(DEFAULT_STATE);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [cursors, setCursors] = useState<Map<string, CursorPosition>>(new Map());
  const [livePreviews, setLivePreviews] = useState<Map<string, InkoElement[]>>(new Map());
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState<Point | null>(null);
  const [currentElement, setCurrentElement] = useState<InkoElement | null>(null);
  const [dragOffset, setDragOffset] = useState<Point | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<Point | null>(null);
  const [resizeState, setResizeState] = useState<{
    elementId: string;
    handle: ResizeHandle;
    originalElement: InkoElement;
    originalBounds: Bounds;
  } | null>(null);
  const [textEditor, setTextEditor] = useState<{
    id: string;
    value: string;
    isNew: boolean;
    previousElement: InkoElement | null;
  } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ start: Point; end: Point } | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const clearPreviewElements = useCallback((elementIds: string[]) => {
    if (elementIds.length === 0) return;

    setLivePreviews((previous) => {
      const ids = new Set(elementIds);
      let changed = false;
      const next = new Map<string, InkoElement[]>();

      previous.forEach((previewElements, socketId) => {
        const filtered = previewElements.filter((element) => !ids.has(element.id));
        if (filtered.length !== previewElements.length) {
          changed = true;
        }
        if (filtered.length > 0) {
          next.set(socketId, filtered);
        }
      });

      return changed ? next : previous;
    });
  }, []);

  // Socket connection
  const socket = useSocket({
    roomId,
    user,
    onElementCreated: useCallback((el: InkoElement) => {
      clearPreviewElements([el.id]);
      setElements((prev) => mergeElements(prev, [el]));
    }, [clearPreviewElements]),
    onElementUpdated: useCallback((el: InkoElement) => {
      clearPreviewElements([el.id]);
      setElements((prev) => mergeElements(prev, [el]));
    }, [clearPreviewElements]),
    onElementDeleted: useCallback((id: string) => {
      clearPreviewElements([id]);
      setElements((prev) => prev.map((e) => (e.id === id ? { ...e, isDeleted: true } : e)));
    }, [clearPreviewElements]),
    onElementsBatched: useCallback((els: InkoElement[]) => {
      clearPreviewElements(els.map((element) => element.id));
      setElements((prev) => mergeElements(prev, els));
    }, [clearPreviewElements]),
    onCursorUpdate: useCallback((cursor: CursorPosition) => {
      setCursors((prev) => new Map(prev).set(cursor.socketId, cursor));
    }, []),
    onUserJoined: useCallback(() => {}, []),
    onUserLeft: useCallback((data: { socketId: string }) => {
      setCursors((prev) => {
        const next = new Map(prev);
        next.delete(data.socketId);
        return next;
      });
      setLivePreviews((previous) => {
        if (!previous.has(data.socketId)) return previous;
        const next = new Map(previous);
        next.delete(data.socketId);
        return next;
      });
    }, []),
    onDrawingProgress: useCallback((data) => {
      const event: DrawingProgressEvent = {
        socketId: data.socketId,
        mode: data.mode === "preview" ? "preview" : "clear",
        elements: Array.isArray(data.elements)
          ? (data.elements as InkoElement[])
          : undefined,
      };

      setLivePreviews((previous) => {
        const next = new Map(previous);

        if (event.mode === "clear" || !event.elements?.length) {
          next.delete(event.socketId);
          return next;
        }

        next.set(event.socketId, event.elements);
        return next;
      });
    }, []),
  });

  // ── Coordinate transforms ─────────────────────────────────
  const screenToWorld = useCallback(
    (sx: number, sy: number): Point => ({
      x: sx / camera.zoom + camera.x,
      y: sy / camera.zoom + camera.y,
    }),
    [camera]
  );

  const zoomAtScreenPoint = useCallback((targetZoom: number, sx: number, sy: number) => {
    setCamera((previous) => {
      const nextZoom = Math.min(5, Math.max(0.1, targetZoom));
      if (nextZoom === previous.zoom) return previous;

      const worldX = sx / previous.zoom + previous.x;
      const worldY = sy / previous.zoom + previous.y;

      return {
        x: worldX - sx / nextZoom,
        y: worldY - sy / nextZoom,
        zoom: nextZoom,
      };
    });
  }, []);

  // ── Auto-save debounce ────────────────────────────────────
  const debouncedSave = useCallback(
    (els: InkoElement[]) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        fetch(`/api/rooms/${roomSlug}/elements`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ elements: els }),
        }).catch(console.error);
      }, 2000);
    },
    [roomSlug]
  );

  const emitLivePreview = useCallback(
    (previewElements: InkoElement[]) => {
      socket.emitDrawingProgress({
        mode: "preview",
        elements: previewElements,
      });
    },
    [socket]
  );

  const clearLivePreview = useCallback(() => {
    socket.emitDrawingProgress({ mode: "clear" });
  }, [socket]);

  useEffect(() => {
    const syncTheme = () => {
      setIsDarkMode(document.documentElement.classList.contains("dark"));
    };

    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (socket.connected) return;
    setCursors(new Map());
    setLivePreviews(new Map());
  }, [socket.connected]);

  // ── Render loop ───────────────────────────────────────────
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = isDarkMode ? "#131a20" : "#fefcf8";
    ctx.fillRect(0, 0, rect.width, rect.height);

    renderGrid(ctx, camera, rect.width, rect.height, isDarkMode ? "dark" : "light");

    const rc = createRoughCanvas(canvas);

    const previewElements = Array.from(livePreviews.values())
      .flat()
      .filter((element) => !element.isDeleted)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    const previewIds = new Set(previewElements.map((element) => element.id));

    const visible = elements.filter(
      (element) =>
        !element.isDeleted &&
        element.id !== textEditor?.id &&
        !previewIds.has(element.id)
    );
    visible
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .forEach((el) => renderElement(rc, ctx, el, camera, isDarkMode ? "dark" : "light"));
    previewElements.forEach((el) =>
      renderElement(rc, ctx, el, camera, isDarkMode ? "dark" : "light")
    );

    if (currentElement) {
      renderElement(rc, ctx, currentElement, camera, isDarkMode ? "dark" : "light");
    }

    selectedIds.forEach((id) => {
      const el = elements.find((e) => e.id === id);
      if (el && !el.isDeleted) {
        renderSelectionBox(ctx, el, camera, isDarkMode ? "dark" : "light");
      }
    });

    if (selectionBox) {
      ctx.save();
      ctx.strokeStyle = "#e76f51";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      const sx = (selectionBox.start.x - camera.x) * camera.zoom;
      const sy = (selectionBox.start.y - camera.y) * camera.zoom;
      const ex = (selectionBox.end.x - camera.x) * camera.zoom;
      const ey = (selectionBox.end.y - camera.y) * camera.zoom;
      ctx.strokeRect(sx, sy, ex - sx, ey - sy);
      ctx.fillStyle = isDarkMode ? "rgba(231, 111, 81, 0.09)" : "rgba(231, 111, 81, 0.05)";
      ctx.fillRect(sx, sy, ex - sx, ey - sy);
      ctx.restore();
    }
  }, [camera, currentElement, elements, isDarkMode, livePreviews, selectedIds, selectionBox, textEditor]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [render]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      rafRef.current = requestAnimationFrame(render);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [render]);

  // ── Create element helper ─────────────────────────────────
  const createElement = useCallback(
    (type: InkoElement["type"], start: Point): InkoElement => {
      const base: InkoElement = {
        id: uuid(),
        type,
        x: start.x,
        y: start.y,
        width: 0,
        height: 0,
        points: type === "freedraw" ? [{ x: 0, y: 0 }] : undefined,
        strokeColor: appState.strokeColor,
        fillColor: appState.fillColor,
        strokeWidth: appState.strokeWidth,
        roughness: appState.roughness,
        opacity: appState.opacity,
        fontSize: appState.fontSize,
        fontFamily: appState.fontFamily,
        text: type === "text" ? "" : undefined,
        rotation: 0,
        isDeleted: false,
        orderIndex: elements.length,
        version: 1,
      };

      return type === "text"
        ? withMeasuredText(base, "", appState.fontSize, DEFAULT_TEXT_WIDTH)
        : base;
    },
    [appState, elements.length]
  );

  const selectedElement =
    selectedIds.size === 1
      ? elements.find((element) => selectedIds.has(element.id) && !element.isDeleted) ?? null
      : null;

  const getResizeHandleAtPoint = useCallback(
    (element: InkoElement, sx: number, sy: number): ResizeHandle | null => {
      const endpoints = getLinearEndpoints(element);
      if (endpoints) {
        const startX = (endpoints.start.x - camera.x) * camera.zoom;
        const startY = (endpoints.start.y - camera.y) * camera.zoom;
        const endX = (endpoints.end.x - camera.x) * camera.zoom;
        const endY = (endpoints.end.y - camera.y) * camera.zoom;
        const hitRadius = HANDLE_SIZE / 2 + 4;

        if (Math.hypot(sx - startX, sy - startY) <= hitRadius) {
          return "start";
        }

        if (Math.hypot(sx - endX, sy - endY) <= hitRadius) {
          return "end";
        }

        return null;
      }

      const bounds = getElementBounds(element);
      const x1 = (bounds.minX - camera.x) * camera.zoom;
      const y1 = (bounds.minY - camera.y) * camera.zoom;
      const x2 = (bounds.maxX - camera.x) * camera.zoom;
      const y2 = (bounds.maxY - camera.y) * camera.zoom;
      const middleX = (x1 + x2) / 2;
      const middleY = (y1 + y2) / 2;

      const handles: [ResizeHandle, number, number][] = [
        ["nw", x1 - SELECTION_PADDING, y1 - SELECTION_PADDING],
        ["n", middleX, y1 - SELECTION_PADDING],
        ["ne", x2 + SELECTION_PADDING, y1 - SELECTION_PADDING],
        ["e", x2 + SELECTION_PADDING, middleY],
        ["se", x2 + SELECTION_PADDING, y2 + SELECTION_PADDING],
        ["s", middleX, y2 + SELECTION_PADDING],
        ["sw", x1 - SELECTION_PADDING, y2 + SELECTION_PADDING],
        ["w", x1 - SELECTION_PADDING, middleY],
      ];

      return (
        handles.find(([, hx, hy]) => {
          const withinX = Math.abs(sx - hx) <= HANDLE_SIZE / 2 + 2;
          const withinY = Math.abs(sy - hy) <= HANDLE_SIZE / 2 + 2;
          return withinX && withinY;
        })?.[0] ?? null
      );
    },
    [camera]
  );

  const beginTextEditing = useCallback((element: InkoElement, isNew: boolean) => {
    const value = element.text || "";
    textValueRef.current = value;
    textCommitModeRef.current = "commit";
    setTextEditor({
      id: element.id,
      value,
      isNew,
      previousElement: isNew ? null : { ...element },
    });
  }, []);

  const queueTextEditing = useCallback(
    (element: InkoElement, isNew: boolean) => {
      if (textEditorFrameRef.current !== null) {
        cancelAnimationFrame(textEditorFrameRef.current);
      }

      textEditorFrameRef.current = requestAnimationFrame(() => {
        beginTextEditing(element, isNew);
        textEditorFrameRef.current = null;
      });
    },
    [beginTextEditing]
  );

  const finishTextEditing = useCallback(
    (mode: "commit" | "cancel") => {
      if (!textEditor) return;

      const latestValue = textValueRef.current;
      const current = elements.find((element) => element.id === textEditor.id);
      if (!current) {
        clearLivePreview();
        setTextEditor(null);
        return;
      }

      if (mode === "cancel") {
        if (textEditor.isNew) {
          setElements((previous) => previous.filter((element) => element.id !== textEditor.id));
          setSelectedIds(new Set());
        } else if (textEditor.previousElement) {
          setElements((previous) =>
            previous.map((element) =>
              element.id === textEditor.id ? textEditor.previousElement! : element
            )
          );
        }
        clearLivePreview();
        setTextEditor(null);
        return;
      }

      if (!latestValue.trim()) {
        if (textEditor.isNew) {
          setElements((previous) => previous.filter((element) => element.id !== textEditor.id));
          setSelectedIds(new Set());
        } else if (textEditor.previousElement) {
          const deleted = {
            ...textEditor.previousElement,
            isDeleted: true,
            version: textEditor.previousElement.version + 1,
          };
          const nextElements = elements.map((element) =>
            element.id === textEditor.id ? deleted : element
          );
          setElements(nextElements);
          historyRef.current.push({
            type: "delete",
            elements: [deleted],
            previousElements: [textEditor.previousElement],
          });
          socket.emitElementDelete(textEditor.id);
          debouncedSave(nextElements);
          setSelectedIds(new Set());
        }

        clearLivePreview();
        setTextEditor(null);
        return;
      }

      const committedBase = withMeasuredText(current, latestValue, current.fontSize);
      const committed = textEditor.isNew
        ? committedBase
        : {
            ...committedBase,
            version: (textEditor.previousElement?.version ?? current.version) + 1,
          };
      const nextElements = elements.map((element) =>
        element.id === textEditor.id ? committed : element
      );

      setElements(nextElements);

      if (textEditor.isNew) {
        historyRef.current.push({
          type: "create",
          elements: [committed],
          previousElements: [],
        });
        socket.emitElementCreate(committed);
        debouncedSave(nextElements);
      } else if (textEditor.previousElement && hasElementChanged(textEditor.previousElement, committed)) {
        historyRef.current.push({
          type: "update",
          elements: [committed],
          previousElements: [textEditor.previousElement],
        });
        socket.emitElementUpdate(committed);
        debouncedSave(nextElements);
      }

      clearLivePreview();
      setTextEditor(null);
    },
    [clearLivePreview, debouncedSave, elements, socket, textEditor]
  );

  // ── Mouse handlers ────────────────────────────────────────
  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      if (textEditor) {
        return;
      }

      if (!e.isPrimary) return;
      if (
        activePointerIdRef.current !== null &&
        activePointerIdRef.current !== e.pointerId
      ) {
        return;
      }

      activePointerIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();

      const rect = canvasRef.current!.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = screenToWorld(sx, sy);

      // Middle-click or space+click → pan
      if (e.button === 1 || appState.tool === "pan") {
        setIsPanning(true);
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      if (appState.tool === "select") {
        if (selectedElement) {
          const handle = getResizeHandleAtPoint(selectedElement, sx, sy);
          if (handle) {
            setResizeState({
              elementId: selectedElement.id,
              handle,
              originalElement: { ...selectedElement },
              originalBounds: getElementBounds(selectedElement),
            });
            setIsDrawing(true);
            setSelectedIds(new Set([selectedElement.id]));
            return;
          }
        }

        const clicked = [...elements]
          .filter((element) => !element.isDeleted)
          .reverse()
          .find((element) => hitTest(element, world));

        if (clicked?.type === "text" && e.detail >= 2 && !e.shiftKey) {
          setSelectedIds(new Set([clicked.id]));
          queueTextEditing(clicked, false);
          return;
        }

        if (clicked) {
          if (e.shiftKey) {
            setSelectedIds((prev) => {
              const next = new Set(prev);
              if (next.has(clicked.id)) next.delete(clicked.id);
              else next.add(clicked.id);
              return next;
            });
            return;
          } else {
            const nextSelected = selectedIds.has(clicked.id)
              ? new Set(selectedIds)
              : new Set([clicked.id]);
            setSelectedIds(nextSelected);
            dragSnapshotRef.current = elements
              .filter((element) => nextSelected.has(element.id))
              .map((element) => ({
                ...element,
                points: element.points?.map((point) => ({ ...point })),
              }));
            setDragOffset(world);
            setIsDrawing(true);
          }
        } else {
          setSelectedIds(new Set());
          setSelectionBox({ start: world, end: world });
          setIsDrawing(true);
        }
        return;
      }

      if (appState.tool === "eraser") {
        const hit = [...elements]
          .filter((el) => !el.isDeleted)
          .reverse()
          .find((el) => hitTest(el, world));
        if (hit) {
          const prev = { ...hit };
          const updated = { ...hit, isDeleted: true };
          setElements((els) => els.map((e) => (e.id === hit.id ? updated : e)));
          historyRef.current.push({
            type: "delete",
            elements: [updated],
            previousElements: [prev],
          });
          socket.emitElementDelete(hit.id);
          debouncedSave(elements.map((e) => (e.id === hit.id ? updated : e)));
        }
        return;
      }

      // Text tool — create and immediately edit
      if (appState.tool === "text") {
        const el = createElement("text", world);
        setElements((prev) => [...prev, el]);
        setSelectedIds(new Set([el.id]));
        queueTextEditing(el, true);
        setAppState((prev) => ({ ...prev, tool: "select" }));
        return;
      }

      // Shape / line / arrow / freedraw tools
      const el = createElement(appState.tool as InkoElement["type"], world);
      setCurrentElement(el);
      setDrawStart(world);
      setIsDrawing(true);
    },
    [
      appState.tool,
      createElement,
      debouncedSave,
      elements,
      getResizeHandleAtPoint,
      queueTextEditing,
      screenToWorld,
      selectedElement,
      selectedIds,
      socket,
      textEditor,
    ]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      if (!e.isPrimary) return;
      if (
        activePointerIdRef.current !== null &&
        activePointerIdRef.current !== e.pointerId
      ) {
        return;
      }

      const rect = canvasRef.current!.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = screenToWorld(sx, sy);

      socket.emitCursorMove(world.x, world.y);

      // Panning
      if (isPanning && panStart) {
        const dx = (e.clientX - panStart.x) / camera.zoom;
        const dy = (e.clientY - panStart.y) / camera.zoom;
        setCamera((prev) => ({ ...prev, x: prev.x - dx, y: prev.y - dy }));
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      if (!isDrawing) return;

      if (resizeState) {
        const resizedElement = isEndpointHandle(resizeState.handle)
          ? resizeLinearElementToPoint(
              resizeState.originalElement,
              resizeState.handle,
              world
            )
          : resizeElementToBounds(
              resizeState.originalElement,
              resizeState.originalBounds,
              clampBounds(
                {
                  minX: resizeState.handle.includes("w")
                    ? world.x
                    : resizeState.originalBounds.minX,
                  minY: resizeState.handle.includes("n")
                    ? world.y
                    : resizeState.originalBounds.minY,
                  maxX: resizeState.handle.includes("e")
                    ? world.x
                    : resizeState.originalBounds.maxX,
                  maxY: resizeState.handle.includes("s")
                    ? world.y
                    : resizeState.originalBounds.maxY,
                },
                resizeState.handle
              )
            );

        setElements((prev) =>
          prev.map((element) =>
            element.id === resizeState.elementId ? resizedElement : element
          )
        );
        emitLivePreview([resizedElement]);
        return;
      }

      // Selection box
      if (selectionBox) {
        setSelectionBox((prev) => (prev ? { ...prev, end: world } : null));
        return;
      }

      // Dragging selected elements
      if (appState.tool === "select" && dragOffset && selectedIds.size > 0) {
        const dx = world.x - dragOffset.x;
        const dy = world.y - dragOffset.y;
        if (dx !== 0 || dy !== 0) {
          const nextSelectedElements = dragSnapshotRef.current
            .filter((snapshot) => selectedIds.has(snapshot.id))
            .map((snapshot) => ({
              ...snapshot,
              x: snapshot.x + dx,
              y: snapshot.y + dy,
              version: snapshot.version + 1,
            }));
          const nextById = new Map(nextSelectedElements.map((element) => [element.id, element]));

          setElements((prev) =>
            prev.map((el) => {
              if (!selectedIds.has(el.id)) return el;
              return nextById.get(el.id) ?? el;
            })
          );
          emitLivePreview(nextSelectedElements);
        }
        return;
      }

      // Drawing in progress
      if (currentElement && drawStart) {
        const updated = { ...currentElement };

        if (updated.type === "freedraw") {
          // Freedraw: append points incrementally
          const relPoint = { x: world.x - updated.x, y: world.y - updated.y };
          updated.points = [...(updated.points || []), relPoint];
          const allX = updated.points.map((p) => p.x);
          const allY = updated.points.map((p) => p.y);
          updated.width = Math.max(...allX) - Math.min(...allX);
          updated.height = Math.max(...allY) - Math.min(...allY);
        } else if (updated.type === "line" || updated.type === "arrow") {
          // Line/Arrow: straight from start to current mouse position
          // Store as width/height offset from origin (x,y = drawStart)
          updated.width = world.x - drawStart.x;
          updated.height = world.y - drawStart.y;
        } else {
          // Shapes: rectangle, ellipse, diamond
          const x = Math.min(drawStart.x, world.x);
          const y = Math.min(drawStart.y, world.y);
          const w = Math.abs(world.x - drawStart.x);
          const h = e.shiftKey ? w : Math.abs(world.y - drawStart.y);
          updated.x = x;
          updated.y = y;
          updated.width = w;
          updated.height = h;
        }

        setCurrentElement(updated);
        emitLivePreview([updated]);
      }
    },
    [
      appState.tool,
      camera.zoom,
      currentElement,
      drawStart,
      emitLivePreview,
      dragOffset,
      isDrawing,
      isPanning,
      panStart,
      resizeState,
      screenToWorld,
      selectedIds,
      selectionBox,
      socket,
    ]
  );

  const handlePointerUp = useCallback((e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    if (
      activePointerIdRef.current !== null &&
      activePointerIdRef.current !== e.pointerId
    ) {
      return;
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    activePointerIdRef.current = null;

    if (isPanning) {
      setIsPanning(false);
      setPanStart(null);
      return;
    }

    // Finalize selection box
    if (selectionBox) {
      const minX = Math.min(selectionBox.start.x, selectionBox.end.x);
      const minY = Math.min(selectionBox.start.y, selectionBox.end.y);
      const maxX = Math.max(selectionBox.start.x, selectionBox.end.x);
      const maxY = Math.max(selectionBox.start.y, selectionBox.end.y);

      const selected = elements.filter((el) => {
        if (el.isDeleted) return false;
        const b = getElementBounds(el);
        return b.minX >= minX && b.minY >= minY && b.maxX <= maxX && b.maxY <= maxY;
      });
      setSelectedIds(new Set(selected.map((e) => e.id)));
      setSelectionBox(null);
      setIsDrawing(false);
      return;
    }

    if (resizeState) {
      const resized = elements.find((element) => element.id === resizeState.elementId);
      if (resized && hasElementChanged(resizeState.originalElement, resized)) {
        historyRef.current.push({
          type: "update",
          elements: [resized],
          previousElements: [resizeState.originalElement],
        });
        socket.emitElementUpdate(resized);
        debouncedSave(elements);
      }
      clearLivePreview();
      setResizeState(null);
      setIsDrawing(false);
      return;
    }

    // Finalize drag
    if (appState.tool === "select" && dragOffset && selectedIds.size > 0) {
      const updatedEls = elements.filter((element) => selectedIds.has(element.id));
      const changedElements = updatedEls.filter((element) => {
        const previous = dragSnapshotRef.current.find((snapshot) => snapshot.id === element.id);
        return previous ? hasElementChanged(previous, element) : false;
      });

      if (changedElements.length > 0) {
        historyRef.current.push({
          type: "update",
          elements: changedElements,
          previousElements: dragSnapshotRef.current.filter((snapshot) =>
            changedElements.some((element) => element.id === snapshot.id)
          ),
        });
        changedElements.forEach((element) => socket.emitElementUpdate(element));
        debouncedSave(elements);
      }

      clearLivePreview();
      dragSnapshotRef.current = [];
      setDragOffset(null);
      setIsDrawing(false);
      return;
    }

    // Finalize drawn element
    if (currentElement) {
      let isValid = false;

      if (currentElement.type === "freedraw") {
        isValid = (currentElement.points?.length || 0) > 2;
      } else if (currentElement.type === "line" || currentElement.type === "arrow") {
        // Line/arrow valid if it has some length
        const len = Math.sqrt(currentElement.width ** 2 + currentElement.height ** 2);
        isValid = len > 3;
      } else {
        isValid = Math.abs(currentElement.width) >= 3 || Math.abs(currentElement.height) >= 3;
      }

      if (isValid) {
        setElements((prev) => [...prev, currentElement]);
        historyRef.current.push({
          type: "create",
          elements: [currentElement],
          previousElements: [],
        });
        socket.emitElementCreate(currentElement);
        debouncedSave([...elements, currentElement]);
      }

      clearLivePreview();

      setCurrentElement(null);
      setDrawStart(null);
    }

    setIsDrawing(false);
  }, [
    appState.tool,
    currentElement,
    clearLivePreview,
    debouncedSave,
    dragOffset,
    elements,
    isPanning,
    resizeState,
    selectedIds,
    selectionBox,
    socket,
  ]);

  // ── Wheel → zoom ─────────────────────────────────────────
  const handleWheel = useCallback(
    (e: WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const rect = canvasRef.current!.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = Math.exp(-e.deltaY * 0.0025);
        zoomAtScreenPoint(camera.zoom * zoomFactor, sx, sy);
      } else {
        setCamera((prev) => ({
          ...prev,
          x: prev.x + e.deltaX / prev.zoom,
          y: prev.y + e.deltaY / prev.zoom,
        }));
      }
    },
    [camera.zoom, zoomAtScreenPoint]
  );

  // ── Keyboard shortcuts ────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (textEditor) return;
      const mod = e.metaKey || e.ctrlKey;

      const toolMap: Record<string, Tool> = {
        v: "select", h: "pan", r: "rectangle", o: "ellipse",
        d: "diamond", l: "line", a: "arrow", p: "freedraw",
        t: "text", e: "eraser",
      };

      if (!mod && toolMap[e.key]) {
        setAppState((prev) => ({ ...prev, tool: toolMap[e.key] }));
        return;
      }

      if (mod && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        const entry = historyRef.current.undo();
        if (entry) {
          setElements((prev) => {
            const map = new Map(prev.map((el) => [el.id, el]));
            entry.previousElements.forEach((el) => map.set(el.id, el));
            entry.elements.forEach((el) => { if (entry.type === "create") map.delete(el.id); });
            return Array.from(map.values());
          });
        }
        return;
      }

      if (mod && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        const entry = historyRef.current.redo();
        if (entry) {
          setElements((prev) => {
            const map = new Map(prev.map((el) => [el.id, el]));
            entry.elements.forEach((el) => map.set(el.id, el));
            return Array.from(map.values());
          });
        }
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.size > 0) {
        e.preventDefault();
        const deleted = elements.filter((el) => selectedIds.has(el.id));
        setElements((prev) =>
          prev.map((el) => (selectedIds.has(el.id) ? { ...el, isDeleted: true } : el))
        );
        historyRef.current.push({
          type: "delete",
          elements: deleted.map((el) => ({ ...el, isDeleted: true })),
          previousElements: deleted,
        });
        debouncedSave(
          elements.map((element) =>
            selectedIds.has(element.id) ? { ...element, isDeleted: true } : element
          )
        );
        deleted.forEach((el) => socket.emitElementDelete(el.id));
        setSelectedIds(new Set());
        return;
      }

      if (mod && e.key === "a") {
        e.preventDefault();
        setSelectedIds(new Set(elements.filter((el) => !el.isDeleted).map((el) => el.id)));
        return;
      }

      if (e.key === "Escape") {
        setSelectedIds(new Set());
        setResizeState(null);
        setTextEditor(null);
        setAppState((prev) => ({ ...prev, tool: "select" }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [debouncedSave, elements, selectedIds, socket, textEditor]);

  // ── Text editing overlay ──────────────────────────────────
  const editingElement = textEditor
    ? elements.find((element) => element.id === textEditor.id) ?? null
    : null;
  const selectedElements = elements.filter(
    (element) => selectedIds.has(element.id) && !element.isDeleted
  );
  const selectedHasText = selectedElements.some((element) => element.type === "text");
  const selectedSupportsFill = selectedElements.some((element) => supportsFill(element));

  const zoomFromViewportCenter = useCallback((factor: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    zoomAtScreenPoint(camera.zoom * factor, rect.width / 2, rect.height / 2);
  }, [camera.zoom, zoomAtScreenPoint]);

  useEffect(() => {
    if (!textEditor || !textAreaRef.current) return;

    const textarea = textAreaRef.current;
    textarea.focus();
    const length = textarea.value.length;
    textarea.setSelectionRange(length, length);
  }, [textEditor]);

  useEffect(() => {
    return () => {
      if (textEditorFrameRef.current !== null) {
        cancelAnimationFrame(textEditorFrameRef.current);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: isDarkMode ? "#131a20" : "#fefcf8" }}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{
          touchAction: "none",
          cursor:
            appState.tool === "pan"
              ? isPanning ? "grabbing" : "grab"
              : appState.tool === "select"
              ? resizeState
                ? RESIZE_CURSORS[resizeState.handle]
                : "default"
              : "crosshair",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        tabIndex={0}
      />

      {/* Text editing overlay */}
      {editingElement && (
        <textarea
          key={textEditor?.id}
          ref={textAreaRef}
          className="hide-scrollbar absolute z-20 m-0 resize-none overflow-hidden rounded-md border-none p-1 outline-none"
          style={{
            left: (editingElement.x - camera.x) * camera.zoom,
            top: (editingElement.y - camera.y) * camera.zoom,
            fontSize: editingElement.fontSize * camera.zoom,
            lineHeight: 1.3,
            fontFamily:
              editingElement.fontFamily === "hand"
                ? "'Caveat', cursive"
                : editingElement.fontFamily === "code"
                ? "'JetBrains Mono', monospace"
                : "system-ui, sans-serif",
            color: resolveThemeStrokeColor(
              editingElement.strokeColor,
              isDarkMode ? "dark" : "light"
            ),
            width: editingElement.width * camera.zoom,
            minWidth: 120 * camera.zoom,
            height: editingElement.height * camera.zoom,
            minHeight: editingElement.fontSize * camera.zoom * 1.5,
            caretColor: "#e76f51",
            backgroundColor: isDarkMode ? "rgba(255, 255, 255, 0.03)" : "transparent",
            overflow: "hidden",
            scrollbarWidth: "none",
            msOverflowStyle: "none",
          }}
          autoFocus
          value={textEditor?.value ?? ""}
          onChange={(e) => {
            const text = e.target.value;
            textValueRef.current = text;
            setTextEditor((previous) =>
              previous ? { ...previous, value: text } : previous
            );
            let updatedTextElement: InkoElement | null = null;
            setElements((prev) =>
              prev.map((el) =>
                el.id === textEditor?.id
                  ? (updatedTextElement = withMeasuredText(el, text))
                  : el
              )
            );
            if (updatedTextElement) {
              emitLivePreview([updatedTextElement]);
            }
          }}
          onBlur={() => {
            finishTextEditing(textCommitModeRef.current);
            textCommitModeRef.current = "commit";
          }}
          onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === "Escape") {
              textCommitModeRef.current = "cancel";
              e.currentTarget.blur();
              e.preventDefault();
            }

            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              textCommitModeRef.current = "commit";
              e.currentTarget.blur();
              e.preventDefault();
            }

            e.stopPropagation();
          }}
        />
      )}

      <Cursors cursors={cursors} camera={camera} />

      <Toolbar
        tool={appState.tool}
        onToolChange={(tool) => setAppState((prev) => ({ ...prev, tool }))}
      />

      {selectedIds.size > 0 && (
        <StylePanel
          appState={appState}
          isDarkMode={isDarkMode}
          showFillControls={selectedSupportsFill}
          showTextControls={selectedHasText}
          onChange={(changes) => {
            setAppState((prev) => ({ ...prev, ...changes }));
            const nextElements = elements.map((element) =>
              selectedIds.has(element.id)
                ? element.type === "text" && typeof changes.fontSize === "number"
                  ? {
                      ...withMeasuredText(
                        { ...element, ...changes },
                        element.text || "",
                        changes.fontSize,
                        element.width || DEFAULT_TEXT_WIDTH
                      ),
                      version: element.version + 1,
                    }
                  : {
                      ...element,
                      ...("fillColor" in changes && !supportsFill(element)
                        ? { ...changes, fillColor: element.fillColor }
                        : changes),
                      version: element.version + 1,
                    }
                : element
            );
            setElements(nextElements);
            nextElements
              .filter((element) => selectedIds.has(element.id))
              .forEach((element) => socket.emitElementUpdate(element));
            debouncedSave(nextElements);
          }}
        />
      )}

      <UserAvatars
        users={socket.users}
        currentUser={user}
        connected={socket.connected}
        latencyMs={socket.latencyMs}
        latencyMode={socket.latencyMode}
      />

      <ZoomControls
        zoom={camera.zoom}
        onZoomIn={() => zoomFromViewportCenter(1.2)}
        onZoomOut={() => zoomFromViewportCenter(1 / 1.2)}
        onReset={() => setCamera({ x: 0, y: 0, zoom: 1 })}
      />
    </div>
  );
}
