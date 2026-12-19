import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getUserId } from "@/lib/session";
import { sanitizeResetDayOverrides } from "@/lib/cycle";

export async function GET() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user] = await db
    .select({
      monthlySalary: users.monthlySalary,
      isBudgetingEnabled: users.budgetingEnabled,
      resetDay: users.resetDay,
      resetDayOverrides: users.resetDayOverrides,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const resetDay = user.resetDay ?? 1;
  return NextResponse.json({
    monthlySalary: user.monthlySalary ?? 0,
    isBudgetingEnabled: user.isBudgetingEnabled ?? true,
    resetDay,
    resetDayOverrides: sanitizeResetDayOverrides(user.resetDayOverrides, resetDay),
  });
}

const resetDayOverridesSchema = z.record(
  z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format bulan harus YYYY-MM"),
  z.number().int().min(1).max(31)
);

const budgetSettingsSchema = z.object({
  monthlySalary: z.number().int().min(0).optional(),
  isBudgetingEnabled: z.boolean().optional(),
  resetDay: z.number().int().min(1).max(31).optional(),
  resetDayOverrides: resetDayOverridesSchema.optional(),
});

export async function PATCH(req: NextRequest) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = budgetSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = {};
  if (parsed.data.monthlySalary !== undefined) {
    update.monthlySalary = parsed.data.monthlySalary;
  }
  if (parsed.data.isBudgetingEnabled !== undefined) {
    update.budgetingEnabled = parsed.data.isBudgetingEnabled;
  }

  if (parsed.data.resetDay !== undefined || parsed.data.resetDayOverrides !== undefined) {
    const [existing] = await db
      .select({
        resetDay: users.resetDay,
        resetDayOverrides: users.resetDayOverrides,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const effectiveResetDay = parsed.data.resetDay ?? existing.resetDay ?? 1;
    const rawOverrides =
      parsed.data.resetDayOverrides !== undefined
        ? parsed.data.resetDayOverrides
        : existing.resetDayOverrides;

    if (parsed.data.resetDay !== undefined) {
      update.resetDay = effectiveResetDay;
    }
    update.resetDayOverrides = sanitizeResetDayOverrides(rawOverrides, effectiveResetDay);
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No changes provided" }, { status: 400 });
  }

  const [updated] = await db
    .update(users)
    .set(update)
    .where(eq(users.id, userId))
    .returning({
      monthlySalary: users.monthlySalary,
      isBudgetingEnabled: users.budgetingEnabled,
      resetDay: users.resetDay,
      resetDayOverrides: users.resetDayOverrides,
    });

  return NextResponse.json({
    monthlySalary: updated.monthlySalary,
    isBudgetingEnabled: updated.isBudgetingEnabled,
    resetDay: updated.resetDay,
    resetDayOverrides: sanitizeResetDayOverrides(updated.resetDayOverrides, updated.resetDay),
  });
}
