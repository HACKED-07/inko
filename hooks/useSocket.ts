"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { io, Socket } from "socket.io-client";
import type { InkoElement, CursorPosition, PresenceUser } from "@/lib/canvas/types";

interface UseSocketOptions {
  roomId: string;
  user: PresenceUser;
  onElementCreated: (element: InkoElement) => void;
  onElementUpdated: (element: InkoElement) => void;
  onElementDeleted: (elementId: string) => void;
  onElementsBatched: (elements: InkoElement[]) => void;
  onCursorUpdate: (cursor: CursorPosition) => void;
  onUserJoined: (user: CursorPosition["user"] & { socketId: string }) => void;
  onUserLeft: (data: { socketId: string }) => void;
  onDrawingProgress: (data: { socketId: string } & Record<string, unknown>) => void;
}

export function useSocket(options: UseSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const usersRef = useRef<(PresenceUser & { socketId: string })[]>([]);
  const pendingSyncProbesRef = useRef(new Map<string, number>());
  const pendingSyncTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  const latencyIntervalRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const [connected, setConnected] = useState(false);
  const [users, setUsers] = useState<
    (PresenceUser & { socketId: string })[]
  >([]);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [latencyMode, setLatencyMode] = useState<"sync" | "server" | null>(null);

  const updateUsers = useCallback(
    (nextUsers: (PresenceUser & { socketId: string })[]) => {
      usersRef.current = nextUsers;
      setUsers(nextUsers);
    },
    []
  );

  const clearPendingProbes = useCallback(() => {
    pendingSyncProbesRef.current.clear();
    pendingSyncTimersRef.current.forEach((timer) => clearTimeout(timer));
    pendingSyncTimersRef.current.clear();
  }, []);

  const recordLatency = useCallback(
    (sample: number, mode: "sync" | "server") => {
      setLatencyMode(mode);
      setLatencyMs((previous) =>
        previous === null ? sample : Math.round(previous * 0.35 + sample * 0.65)
      );
    },
    []
  );

  useEffect(() => {
    const socket = io(window.location.origin, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const measureServerLatency = () => {
      if (!socket.connected) return;
      socket.emit("ping:latency", Date.now());
    };

    const measureSyncLatency = () => {
      if (!socket.connected) return;

      if (usersRef.current.length <= 1) {
        measureServerLatency();
        return;
      }

      const probeId = crypto.randomUUID();
      pendingSyncProbesRef.current.set(probeId, Date.now());

      const fallbackTimer = setTimeout(() => {
        if (!pendingSyncProbesRef.current.has(probeId)) return;
        pendingSyncProbesRef.current.delete(probeId);
        pendingSyncTimersRef.current.delete(probeId);
        measureServerLatency();
      }, 1500);

      pendingSyncTimersRef.current.set(probeId, fallbackTimer);
      socket.emit("sync:probe", { probeId });
    };

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("room:join", {
        roomId: options.roomId,
        user: options.user,
      });
      measureSyncLatency();
      latencyIntervalRef.current = setInterval(measureSyncLatency, 5000);
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setLatencyMs(null);
      setLatencyMode(null);
      clearPendingProbes();
      if (latencyIntervalRef.current) clearInterval(latencyIntervalRef.current);
      updateUsers([]);
    });

    socket.on("room:users", (roomUsers) => {
      updateUsers(roomUsers);
    });

    socket.on("user:joined", (user) => {
      updateUsers([
        ...usersRef.current.filter((existingUser) => existingUser.socketId !== user.socketId),
        user,
      ]);
      options.onUserJoined(user);
    });

    socket.on("user:left", (data) => {
      updateUsers(
        usersRef.current.filter((existingUser) => existingUser.socketId !== data.socketId)
      );
      options.onUserLeft(data);
    });

    socket.on("element:created", (element) => {
      options.onElementCreated(element);
    });

    socket.on("element:updated", (element) => {
      options.onElementUpdated(element);
    });

    socket.on("element:deleted", ({ elementId }) => {
      options.onElementDeleted(elementId);
    });

    socket.on("elements:batched", ({ elements }) => {
      options.onElementsBatched(elements);
    });

    socket.on("cursor:update", (cursor) => {
      options.onCursorUpdate(cursor);
    });

    socket.on("drawing:progress", (data) => {
      options.onDrawingProgress(data);
    });

    socket.on("pong:latency", (sentAt: number) => {
      recordLatency(Date.now() - sentAt, "server");
    });

    socket.on("sync:probe", ({ probeId, originSocketId }) => {
      socket.emit("sync:ack", { probeId, originSocketId });
    });

    socket.on("sync:ack", ({ probeId }: { probeId: string }) => {
      const sentAt = pendingSyncProbesRef.current.get(probeId);
      if (!sentAt) return;

      pendingSyncProbesRef.current.delete(probeId);
      const timer = pendingSyncTimersRef.current.get(probeId);
      if (timer) {
        clearTimeout(timer);
        pendingSyncTimersRef.current.delete(probeId);
      }

      const roundTrip = Date.now() - sentAt;
      recordLatency(Math.max(1, Math.round(roundTrip / 2)), "sync");
    });

    return () => {
      clearPendingProbes();
      if (latencyIntervalRef.current) clearInterval(latencyIntervalRef.current);
      socket.emit("room:leave");
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearPendingProbes, options.roomId, options.user.id, recordLatency, updateUsers]);

  const emitCursorMove = useCallback((x: number, y: number) => {
    socketRef.current?.emit("cursor:move", { x, y });
  }, []);

  const emitElementCreate = useCallback((element: InkoElement) => {
    socketRef.current?.emit("element:create", element);
  }, []);

  const emitElementUpdate = useCallback((element: InkoElement) => {
    socketRef.current?.emit("element:update", element);
  }, []);

  const emitElementDelete = useCallback((elementId: string) => {
    socketRef.current?.emit("element:delete", elementId);
  }, []);

  const emitBatch = useCallback((elements: InkoElement[]) => {
    socketRef.current?.emit("elements:batch", elements);
  }, []);

  const emitDrawingProgress = useCallback(
    (data: Record<string, unknown>) => {
      socketRef.current?.emit("drawing:progress", data);
    },
    []
  );

  return {
    connected,
    users,
    latencyMs,
    latencyMode,
    emitCursorMove,
    emitElementCreate,
    emitElementUpdate,
    emitElementDelete,
    emitBatch,
    emitDrawingProgress,
  };
}
