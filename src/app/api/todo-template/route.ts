import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { todoTemplate } from "@/db/schema";

export const dynamic = "force-dynamic";

/** List the master to-do templates (used to seed new periods). */
export async function GET() {
  const db = getDb();
  const templates = await db
    .select()
    .from(todoTemplate)
    .orderBy(asc(todoTemplate.createdAt));

  return NextResponse.json(templates);
}

/** Add a new template task. */
export async function POST(request: Request) {
  let body: { taskName?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const taskName = body.taskName?.trim();
  if (!taskName) {
    return NextResponse.json(
      { error: "Nama tugas wajib diisi" },
      { status: 400 },
    );
  }

  const db = getDb();
  const newId = crypto.randomUUID();

  await db.insert(todoTemplate).values({
    id: newId,
    taskName,
    isActive: true,
  });

  const template = await db.query.todoTemplate.findFirst({
    where: (table, { eq }) => eq(table.id, newId),
  });

  return NextResponse.json(template, { status: 201 });
}
