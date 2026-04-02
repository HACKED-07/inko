import { auth } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CURSOR_COLORS } from "@/lib/canvas/types";
import { RoomClient } from "./RoomClient";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const room = await prisma.room.findUnique({
    where: { slug },
    include: {
      elements: {
        where: { isDeleted: false },
        orderBy: { orderIndex: "asc" },
      },
    },
  });

  if (!room) notFound();

  // Anyone with the link can join — auto-add as member if not already
  const isOwner = room.ownerId === session.user.id;
  if (!isOwner) {
    const existing = await prisma.roomMember.findUnique({
      where: {
        roomId_userId: { roomId: room.id, userId: session.user.id },
      },
    });
    if (!existing) {
      await prisma.roomMember.create({
        data: {
          roomId: room.id,
          userId: session.user.id,
          role: "EDITOR",
        },
      });
    }
  }

  // Assign a consistent color based on user id
  const colorIndex =
    session.user.id
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % CURSOR_COLORS.length;

  const user = {
    id: session.user.id,
    name: session.user.name || "Anonymous",
    color: CURSOR_COLORS[colorIndex],
  };

  const initialElements = room.elements.map((el) => ({
    id: el.id,
    type: el.type as "rectangle" | "ellipse" | "diamond" | "line" | "arrow" | "freedraw" | "text",
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    points: el.points as { x: number; y: number }[] | undefined,
    strokeColor: el.strokeColor,
    fillColor: el.fillColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    opacity: el.opacity,
    text: el.text || undefined,
    fontSize: el.fontSize,
    fontFamily: el.fontFamily,
    rotation: el.rotation,
    isDeleted: el.isDeleted,
    orderIndex: el.orderIndex,
    groupId: el.groupId || undefined,
    version: el.version,
  }));

  return (
    <RoomClient
      roomId={room.id}
      roomName={room.name}
      roomSlug={room.slug}
      user={user}
      initialElements={initialElements}
    />
  );
}
