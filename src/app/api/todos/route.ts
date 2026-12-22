import { NextResponse } from "next/server";
import { eq, asc } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyPeriod, monthlyTodo, todoTemplate } from "@/db/schema";

export const dynamic = "force-dynamic";

/**
 * POST /api/todos — Consolidated RPC endpoint for all todo operations
 * to reduce Cloudflare Worker edge bundle size.
 */
export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, payload } = body;
  const db = getDb();

  switch (action) {
    case "ADD": {
      const { periodId, taskName } = payload || {};
      if (!periodId) return NextResponse.json({ error: "periodId wajib diisi" }, { status: 400 });
      const name = taskName?.trim();
      if (!name) return NextResponse.json({ error: "Nama tugas wajib diisi" }, { status: 400 });

      const period = await db.query.monthlyPeriod.findFirst({
        where: eq(monthlyPeriod.id, periodId),
      });
      if (!period) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });

      const newId = crypto.randomUUID();
      await db.insert(monthlyTodo).values({ id: newId, periodId, taskName: name });

      const todo = await db.query.monthlyTodo.findFirst({
        where: eq(monthlyTodo.id, newId),
      });
      return NextResponse.json(todo, { status: 201 });
    }

    case "SEED": {
      const { periodId } = payload || {};
      if (!periodId) return NextResponse.json({ error: "periodId wajib diisi" }, { status: 400 });

      const period = await db.query.monthlyPeriod.findFirst({
        where: eq(monthlyPeriod.id, periodId),
        with: { todos: true },
      });
      if (!period) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });

      const templates = await db.query.todoTemplate.findMany({
        where: eq(todoTemplate.isActive, true),
        orderBy: [asc(todoTemplate.createdAt)],
      });

      if (templates.length === 0) return NextResponse.json({ created: 0, message: "Tidak ada template aktif" });

      const existingNames = new Set(period.todos.map((t) => t.taskName));
      const toCreate = templates.filter((t) => !existingNames.has(t.taskName));

      if (toCreate.length === 0) return NextResponse.json({ created: 0, message: "Semua template sudah ada di periode ini" });

      await db.batch(
        toCreate.map((t) =>
          db.insert(monthlyTodo).values({
            id: crypto.randomUUID(),
            periodId,
            taskName: t.taskName,
            isDone: false,
          }) as any,
        ) as [any, ...any[]],
      );
      return NextResponse.json({ created: toCreate.length });
    }

    case "UPDATE": {
      const { id, taskName, isDone } = payload || {};
      if (!id) return NextResponse.json({ error: "id wajib diisi" }, { status: 400 });

      const todo = await db.query.monthlyTodo.findFirst({
        where: eq(monthlyTodo.id, id),
      });
      if (!todo) return NextResponse.json({ error: "Todo tidak ditemukan" }, { status: 404 });

      const updateData: Partial<typeof monthlyTodo.$inferInsert> = {};
      if (taskName !== undefined) updateData.taskName = taskName;
      if (isDone !== undefined) {
        updateData.isDone = isDone;
      } else if (taskName === undefined) {
        updateData.isDone = !todo.isDone;
      }

      if (Object.keys(updateData).length > 0) {
        await db.update(monthlyTodo).set(updateData).where(eq(monthlyTodo.id, id));
      }

      const updated = await db.query.monthlyTodo.findFirst({
        where: eq(monthlyTodo.id, id),
      });
      return NextResponse.json(updated);
    }

    case "DELETE": {
      const { id } = payload || {};
      if (!id) return NextResponse.json({ error: "id wajib diisi" }, { status: 400 });

      const todo = await db.query.monthlyTodo.findFirst({
        where: eq(monthlyTodo.id, id),
      });
      if (!todo) return NextResponse.json({ error: "Todo tidak ditemukan" }, { status: 404 });

      await db.delete(monthlyTodo).where(eq(monthlyTodo.id, id));
      return NextResponse.json({ ok: true });
    }

    default:
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }
}
