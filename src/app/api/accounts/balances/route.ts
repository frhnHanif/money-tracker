import { NextResponse } from "next/server";
import { getUserId } from "@/lib/session";
import {
  getAccounts,
  getAccountsMonthNetBatch,
  getUserCycleConfig,
} from "@/lib/db/queries";
import { getCurrentCycle } from "@/lib/cycle";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allAccounts = await getAccounts(userId);
  const cycleConfig = await getUserCycleConfig(userId);
  const now = new Date();
  const { month, year } = getCurrentCycle(
    cycleConfig.resetDay,
    now,
    cycleConfig.resetDayOverrides
  );

  const monthNetMap = await getAccountsMonthNetBatch(userId, month, year, cycleConfig);

  const balances: Record<
    number,
    { balance: number; monthNet: number }
  > = {};

  for (const acc of allAccounts) {
    balances[acc.id] = {
      balance: acc.currentBalance ?? 0,
      monthNet: monthNetMap[acc.id] || 0,
    };
  }

  return NextResponse.json(balances);
}
