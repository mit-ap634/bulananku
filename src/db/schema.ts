import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";

// ─── MonthlyPeriod ────────────────────────────────────────────────────────────
export const monthlyPeriod = sqliteTable("MonthlyPeriod", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  monthYear: text("monthYear").notNull().unique(),
  totalNetIncome: real("totalNetIncome").notNull().default(0),
  createdAt: text("createdAt")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
  updatedAt: text("updatedAt")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
});

export const monthlyPeriodRelations = relations(monthlyPeriod, ({ many }) => ({
  incomes: many(incomeItem),
  allocations: many(budgetAllocation),
  todos: many(monthlyTodo),
}));

// ─── IncomeItem ───────────────────────────────────────────────────────────────
// type: "INCOME" | "DEDUCTION"
// deductionType: "PERCENTAGE" | "FIXED"
export const incomeItem = sqliteTable("IncomeItem", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  periodId: text("periodId")
    .notNull()
    .references(() => monthlyPeriod.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  amount: real("amount").notNull().default(0),
  type: text("type", { enum: ["INCOME", "DEDUCTION"] })
    .notNull()
    .default("INCOME"),
  deductionType: text("deductionType", { enum: ["PERCENTAGE", "FIXED"] })
    .notNull()
    .default("FIXED"),
  percentageValue: real("percentageValue"),
  targetIncomeId: text("targetIncomeId"),
  isDone: integer("isDone", { mode: "boolean" }).notNull().default(false),
});

export const incomeItemRelations = relations(incomeItem, ({ one }) => ({
  period: one(monthlyPeriod, {
    fields: [incomeItem.periodId],
    references: [monthlyPeriod.id],
  }),
}));

// ─── BudgetAllocation ─────────────────────────────────────────────────────────
// group: "TABUNGAN" | "PENGELUARAN"
// allocationType: "PERCENTAGE" | "FIXED"
export const budgetAllocation = sqliteTable("BudgetAllocation", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  periodId: text("periodId")
    .notNull()
    .references(() => monthlyPeriod.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  group: text("group", { enum: ["TABUNGAN", "PENGELUARAN"] }).notNull(),
  allocationType: text("allocationType", { enum: ["PERCENTAGE", "FIXED"] }).notNull(),
  percentageValue: real("percentageValue"),
  allocatedAmount: real("allocatedAmount").notNull().default(0),
  isDone: integer("isDone", { mode: "boolean" }).notNull().default(false),
});

export const budgetAllocationRelations = relations(budgetAllocation, ({ one }) => ({
  period: one(monthlyPeriod, {
    fields: [budgetAllocation.periodId],
    references: [monthlyPeriod.id],
  }),
}));

// ─── InternalLoan ─────────────────────────────────────────────────────────────
// status: "LUNAS" | "BELUM_LUNAS"
export const internalLoan = sqliteTable("InternalLoan", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  sourceName: text("sourceName").notNull(),
  itemName: text("itemName").notNull(),
  totalAmount: real("totalAmount").notNull(),
  termMonths: integer("termMonths").notNull(),
  paidMonths: integer("paidMonths").notNull().default(0),
  monthlyInstallment: real("monthlyInstallment").notNull(),
  status: text("status", { enum: ["LUNAS", "BELUM_LUNAS"] })
    .notNull()
    .default("BELUM_LUNAS"),
  createdAt: text("createdAt")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
});

export const internalLoanRelations = relations(internalLoan, ({ many }) => ({
  payments: many(loanPaymentHistory),
}));

// ─── LoanPaymentHistory ───────────────────────────────────────────────────────
export const loanPaymentHistory = sqliteTable("LoanPaymentHistory", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  loanId: text("loanId")
    .notNull()
    .references(() => internalLoan.id, { onDelete: "cascade" }),
  installmentNumber: integer("installmentNumber").notNull(),
  amount: real("amount").notNull(),
  periodMonthYear: text("periodMonthYear"),
  paidAt: text("paidAt")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
  note: text("note"),
});

export const loanPaymentHistoryRelations = relations(loanPaymentHistory, ({ one }) => ({
  loan: one(internalLoan, {
    fields: [loanPaymentHistory.loanId],
    references: [internalLoan.id],
  }),
}));

// ─── MonthlyTodo ──────────────────────────────────────────────────────────────
export const monthlyTodo = sqliteTable("MonthlyTodo", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  periodId: text("periodId")
    .notNull()
    .references(() => monthlyPeriod.id, { onDelete: "cascade" }),
  taskName: text("taskName").notNull(),
  isDone: integer("isDone", { mode: "boolean" }).notNull().default(false),
});

export const monthlyTodoRelations = relations(monthlyTodo, ({ one }) => ({
  period: one(monthlyPeriod, {
    fields: [monthlyTodo.periodId],
    references: [monthlyPeriod.id],
  }),
}));

// ─── TodoTemplate ─────────────────────────────────────────────────────────────
export const todoTemplate = sqliteTable("TodoTemplate", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  taskName: text("taskName").notNull(),
  isActive: integer("isActive", { mode: "boolean" }).notNull().default(true),
  createdAt: text("createdAt")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
});

// ─── Inferred Types ───────────────────────────────────────────────────────────
export type MonthlyPeriodRow = typeof monthlyPeriod.$inferSelect;
export type IncomeItemRow = typeof incomeItem.$inferSelect;
export type BudgetAllocationRow = typeof budgetAllocation.$inferSelect;
export type InternalLoanRow = typeof internalLoan.$inferSelect;
export type LoanPaymentHistoryRow = typeof loanPaymentHistory.$inferSelect;
export type MonthlyTodoRow = typeof monthlyTodo.$inferSelect;
export type TodoTemplateRow = typeof todoTemplate.$inferSelect;
