import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PUT /api/rooms/:slug/elements — batch upsert elements
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const room = await prisma.room.findUnique({ where: { slug } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { elements } = await request.json();
  if (!Array.isArray(elements)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Batch upsert using a transaction
  await prisma.$transaction(
    elements.map((el: Record<string, unknown>) =>
      prisma.element.upsert({
        where: { id: el.id as string },
        create: {
          id: el.id as string,
          roomId: room.id,
          type: el.type as string,
          x: el.x as number,
          y: el.y as number,
          width: (el.width as number) || 0,
          height: (el.height as number) || 0,
          points: el.points as object | undefined,
          strokeColor: (el.strokeColor as string) || "#000000",
          fillColor: (el.fillColor as string) || "transparent",
          strokeWidth: (el.strokeWidth as number) || 2,
          roughness: (el.roughness as number) || 1,
          opacity: (el.opacity as number) || 1,
          text: el.text as string | undefined,
          fontSize: (el.fontSize as number) || 20,
          fontFamily: (el.fontFamily as string) || "hand",
          rotation: (el.rotation as number) || 0,
          isDeleted: (el.isDeleted as boolean) || false,
          orderIndex: (el.orderIndex as number) || 0,
          groupId: el.groupId as string | undefined,
          version: (el.version as number) || 1,
        },
        update: {
          type: el.type as string,
          x: el.x as number,
          y: el.y as number,
          width: (el.width as number) || 0,
          height: (el.height as number) || 0,
          points: el.points as object | undefined,
          strokeColor: (el.strokeColor as string) || "#000000",
          fillColor: (el.fillColor as string) || "transparent",
          strokeWidth: (el.strokeWidth as number) || 2,
          roughness: (el.roughness as number) || 1,
          opacity: (el.opacity as number) || 1,
          text: el.text as string | undefined,
          fontSize: (el.fontSize as number) || 20,
          fontFamily: (el.fontFamily as string) || "hand",
          rotation: (el.rotation as number) || 0,
          isDeleted: (el.isDeleted as boolean) || false,
          orderIndex: (el.orderIndex as number) || 0,
          groupId: el.groupId as string | undefined,
          version: (el.version as number) || 1,
        },
      })
    )
  );

  return NextResponse.json({ ok: true });
}
