import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { todoTemplate } from "@/db/schema";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/todo-template/[id]
 * - { taskName }  -> rename
 * - { isActive }  -> activate/deactivate (inactive tasks are not copied
 *                    into new periods; existing period snapshots untouched)
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: { taskName?: string; isActive?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = getDb();
  const template = await db.query.todoTemplate.findFirst({
    where: eq(todoTemplate.id, id),
  });
  if (!template) {
    return NextResponse.json(
      { error: "Template tidak ditemukan" },
      { status: 404 },
    );
  }

  if (body.taskName !== undefined && !body.taskName.trim()) {
    return NextResponse.json(
      { error: "Nama tugas wajib diisi" },
      { status: 400 },
    );
  }

  const updateData: Partial<typeof todoTemplate.$inferInsert> = {};
  if (body.taskName !== undefined) updateData.taskName = body.taskName.trim();
  if (body.isActive !== undefined) updateData.isActive = body.isActive;

  if (Object.keys(updateData).length > 0) {
    await db.update(todoTemplate).set(updateData).where(eq(todoTemplate.id, id));
  }

  const updated = await db.query.todoTemplate.findFirst({
    where: eq(todoTemplate.id, id),
  });
  return NextResponse.json(updated);
}

/** DELETE /api/todo-template/[id] — existing periods are not affected. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();

  const template = await db.query.todoTemplate.findFirst({
    where: eq(todoTemplate.id, id),
  });
  if (!template) {
    return NextResponse.json(
      { error: "Template tidak ditemukan" },
      { status: 404 },
    );
  }

  await db.delete(todoTemplate).where(eq(todoTemplate.id, id));

  return NextResponse.json({ ok: true });
}
