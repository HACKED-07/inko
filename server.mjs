import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = parseInt(process.env.PORT || "3000", 10);
const databaseUrl =
  process.env.DATABASE_URL ||
  "postgresql://inko:inko_dev@localhost:5432/inko?schema=public";

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();
const prisma = new PrismaClient({
  adapter: new PrismaPg(databaseUrl),
});

// In-memory tracking per room
const roomCursors = new Map();    // roomId → Map<socketId, user>
const roomElements = new Map();   // roomId → Map<elementId, element>

app.prepare().then(async () => {
  const httpServer = createServer(handler);

  const io = new Server(httpServer, {
    cors: {
      origin: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  // ── Redis Adapter for horizontal scaling ──────────────────
  try {
    const pubClient = createClient({
      url: process.env.REDIS_URL || "redis://localhost:6379",
    });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    console.log("[inko] Redis pub/sub adapter connected");
  } catch (err) {
    console.warn("[inko] Redis unavailable, running without pub/sub:", err.message);
  }

  // ── Socket.IO event handling ──────────────────────────────
  io.on("connection", (socket) => {
    let currentRoom = null;
    let currentUser = null;

    // Join a room
    socket.on("room:join", async ({ roomId, user }) => {
      currentRoom = roomId;
      currentUser = { ...user, socketId: socket.id };

      socket.join(roomId);

      // Track cursor
      if (!roomCursors.has(roomId)) {
        roomCursors.set(roomId, new Map());
      }
      roomCursors.get(roomId).set(socket.id, currentUser);

      // Broadcast to others in the room
      socket.to(roomId).emit("user:joined", currentUser);

      // Send current users to the new joiner
      const users = Array.from(roomCursors.get(roomId).values());
      socket.emit("room:users", users);

      // Send current element state so new joiners catch up over the socket path too.
      if (!roomElements.has(roomId)) {
        const persistedElements = await prisma.element.findMany({
          where: { roomId },
          orderBy: { orderIndex: "asc" },
        });
        roomElements.set(
          roomId,
          new Map(
            persistedElements.map((element) => [
              element.id,
              serializeElement(element),
            ])
          )
        );
      }

      const elements = Array.from(roomElements.get(roomId).values())
        .sort((a, b) => a.orderIndex - b.orderIndex);

      if (elements.length > 0) {
        socket.emit("elements:batched", { elements });
      }
    });

    // Latency ping — client sends timestamp, server echoes it back
    socket.on("ping:latency", (clientTimestamp) => {
      socket.emit("pong:latency", clientTimestamp);
    });

    socket.on("sync:probe", ({ probeId }) => {
      if (!currentRoom) return;
      socket.to(currentRoom).emit("sync:probe", {
        probeId,
        originSocketId: socket.id,
      });
    });

    socket.on("sync:ack", ({ probeId, originSocketId }) => {
      io.to(originSocketId).emit("sync:ack", {
        probeId,
        socketId: socket.id,
      });
    });

    // Cursor movement
    socket.on("cursor:move", ({ x, y }) => {
      if (!currentRoom || !currentUser) return;
      socket.to(currentRoom).emit("cursor:update", {
        socketId: socket.id,
        x,
        y,
        user: currentUser,
      });
    });

    // Element created — also cache in memory
    socket.on("element:create", (element) => {
      if (!currentRoom) return;
      if (!roomElements.has(currentRoom)) {
        roomElements.set(currentRoom, new Map());
      }
      roomElements.get(currentRoom).set(element.id, element);

      socket.to(currentRoom).emit("element:created", {
        ...element,
        userId: currentUser?.id,
      });
    });

    // Element updated
    socket.on("element:update", (element) => {
      if (!currentRoom) return;
      if (roomElements.has(currentRoom)) {
        roomElements.get(currentRoom).set(element.id, element);
      }
      socket.to(currentRoom).emit("element:updated", {
        ...element,
        userId: currentUser?.id,
      });
    });

    // Element deleted
    socket.on("element:delete", (elementId) => {
      if (!currentRoom) return;
      if (roomElements.has(currentRoom)) {
        const el = roomElements.get(currentRoom).get(elementId);
        if (el) {
          roomElements.get(currentRoom).set(elementId, { ...el, isDeleted: true });
        }
      }
      socket.to(currentRoom).emit("element:deleted", {
        elementId,
        userId: currentUser?.id,
      });
    });

    // Batch update
    socket.on("elements:batch", (elements) => {
      if (!currentRoom) return;
      if (!roomElements.has(currentRoom)) {
        roomElements.set(currentRoom, new Map());
      }
      elements.forEach((el) => {
        roomElements.get(currentRoom).set(el.id, el);
      });
      socket.to(currentRoom).emit("elements:batched", {
        elements,
        userId: currentUser?.id,
      });
    });

    // Drawing progress
    socket.on("drawing:progress", (data) => {
      if (!currentRoom) return;
      socket.to(currentRoom).emit("drawing:progress", {
        ...data,
        socketId: socket.id,
      });
    });

    // Leave room
    socket.on("room:leave", () => {
      if (currentRoom) {
        socket.leave(currentRoom);
        if (roomCursors.has(currentRoom)) {
          roomCursors.get(currentRoom).delete(socket.id);
          if (roomCursors.get(currentRoom).size === 0) {
            roomCursors.delete(currentRoom);
          }
        }
        socket.to(currentRoom).emit("user:left", { socketId: socket.id });
        currentRoom = null;
        currentUser = null;
      }
    });

    // Disconnect
    socket.on("disconnect", () => {
      if (currentRoom) {
        if (roomCursors.has(currentRoom)) {
          roomCursors.get(currentRoom).delete(socket.id);
          if (roomCursors.get(currentRoom).size === 0) {
            roomCursors.delete(currentRoom);
          }
        }
        socket.to(currentRoom).emit("user:left", { socketId: socket.id });
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`[inko] ▸ http://${hostname}:${port}`);
  });
});

function serializeElement(element) {
  return {
    id: element.id,
    type: element.type,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    points: element.points || undefined,
    strokeColor: element.strokeColor,
    fillColor: element.fillColor,
    strokeWidth: element.strokeWidth,
    roughness: element.roughness,
    opacity: element.opacity,
    text: element.text || undefined,
    fontSize: element.fontSize,
    fontFamily: element.fontFamily,
    rotation: element.rotation,
    isDeleted: element.isDeleted,
    orderIndex: element.orderIndex,
    groupId: element.groupId || undefined,
    version: element.version,
  };
}
