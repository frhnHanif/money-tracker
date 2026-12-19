"use client";

import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  sanitizeResetDayOverrides,
  serializeOverridesKey,
  type ResetDayOverrides,
} from "@/lib/cycle";

interface BudgetSettingsResponse {
  monthlySalary: number;
  isBudgetingEnabled: boolean;
  resetDay: number;
  resetDayOverrides: ResetDayOverrides;
}

const getSalaryKey = (userId?: string) =>
  userId ? `monthly_salary_${userId}` : "monthly_salary";
const getEnabledKey = (userId?: string) =>
  userId ? `budgeting_enabled_${userId}` : "budgeting_enabled";
const getResetDayKey = (userId?: string) =>
  userId ? `budget_reset_day_${userId}` : "budget_reset_day";
const getResetDayOverridesKey = (userId?: string) =>
  userId ? `budget_reset_day_overrides_${userId}` : "budget_reset_day_overrides";

function parseCachedOverrides(raw: string | null): ResetDayOverrides {
  if (!raw) return {};
  try {
    return sanitizeResetDayOverrides(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function useBudgetSettings() {
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();
  const userId = session?.user?.id;

  // Local storage cached fallback for instant rendering
  const [cachedSalary, setCachedSalary] = useState<number | null>(null);
  const [cachedEnabled, setCachedEnabled] = useState<boolean | null>(null);
  const [cachedResetDay, setCachedResetDay] = useState<number | null>(null);
  const [cachedOverrides, setCachedOverrides] = useState<ResetDayOverrides | null>(null);

  useEffect(() => {
    if (!userId) return;
    const s = localStorage.getItem(getSalaryKey(userId));
    if (s !== null) {
      const parsed = parseInt(s, 10);
      if (!isNaN(parsed)) setCachedSalary(parsed);
    }
    const e = localStorage.getItem(getEnabledKey(userId));
    if (e !== null) {
      setCachedEnabled(e === "true");
    }
    const r = localStorage.getItem(getResetDayKey(userId));
    if (r !== null) {
      const parsed = parseInt(r, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 31) setCachedResetDay(parsed);
    }
    const o = localStorage.getItem(getResetDayOverridesKey(userId));
    if (o !== null) {
      setCachedOverrides(parseCachedOverrides(o));
    }
  }, [userId]);

  const { data, isLoading } = useQuery<BudgetSettingsResponse>({
    queryKey: ["budget-settings", userId],
    queryFn: async () => {
      const res = await fetch("/api/budget-settings");
      if (!res.ok) throw new Error("Failed to fetch budget settings");
      const json = await res.json();
      const normalized: BudgetSettingsResponse = {
        monthlySalary: json.monthlySalary ?? 0,
        isBudgetingEnabled: json.isBudgetingEnabled ?? true,
        resetDay: json.resetDay ?? 1,
        resetDayOverrides: sanitizeResetDayOverrides(
          json.resetDayOverrides,
          json.resetDay ?? 1
        ),
      };
      if (userId) {
        localStorage.setItem(getSalaryKey(userId), String(normalized.monthlySalary));
        localStorage.setItem(
          getEnabledKey(userId),
          String(normalized.isBudgetingEnabled)
        );
        localStorage.setItem(getResetDayKey(userId), String(normalized.resetDay));
        localStorage.setItem(
          getResetDayOverridesKey(userId),
          JSON.stringify(normalized.resetDayOverrides)
        );
      }
      return normalized;
    },
    enabled: !!userId,
    staleTime: 60 * 1000,
  });

  const invalidateCycleDependents = () => {
    const keys = [
      "four-pockets",
      "summary",
      "breakdown",
      "trend",
      "balances",
      "transactions",
      "report-summary",
      "report-breakdown-expense",
      "report-breakdown-income",
      "report-four-pockets",
      "report-transactions",
      "notifications",
    ];
    for (const k of keys) {
      queryClient.invalidateQueries({ queryKey: [k] });
    }
  };

  const mutation = useMutation({
    mutationFn: async (payload: {
      monthlySalary?: number;
      isBudgetingEnabled?: boolean;
      resetDay?: number;
      resetDayOverrides?: ResetDayOverrides;
    }) => {
      const res = await fetch("/api/budget-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error || "Failed to update budget settings");
      }
      return res.json() as Promise<BudgetSettingsResponse>;
    },
    onMutate: async (newValues) => {
      if (!userId) return;
      const updatesCycle =
        newValues.resetDay !== undefined || newValues.resetDayOverrides !== undefined;

      // Avoid optimistic cache updates for cycle changes so dependent queries
      // do not refetch stale DB data before PATCH commits.
      if (updatesCycle) {
        return { previous: undefined, optimistic: false };
      }

      await queryClient.cancelQueries({ queryKey: ["budget-settings", userId] });
      const previous = queryClient.getQueryData<BudgetSettingsResponse>([
        "budget-settings",
        userId,
      ]);

      if (newValues.monthlySalary !== undefined) {
        localStorage.setItem(getSalaryKey(userId), String(newValues.monthlySalary));
        setCachedSalary(newValues.monthlySalary);
      }
      if (newValues.isBudgetingEnabled !== undefined) {
        localStorage.setItem(
          getEnabledKey(userId),
          String(newValues.isBudgetingEnabled)
        );
        setCachedEnabled(newValues.isBudgetingEnabled);
      }

      queryClient.setQueryData<BudgetSettingsResponse>(
        ["budget-settings", userId],
        (old) => ({
          monthlySalary: newValues.monthlySalary ?? old?.monthlySalary ?? 0,
          isBudgetingEnabled:
            newValues.isBudgetingEnabled ?? old?.isBudgetingEnabled ?? true,
          resetDay: old?.resetDay ?? 1,
          resetDayOverrides: old?.resetDayOverrides ?? {},
        })
      );

      return { previous, optimistic: true };
    },
    onSuccess: (updated) => {
      const normalized: BudgetSettingsResponse = {
        monthlySalary: updated.monthlySalary ?? 0,
        isBudgetingEnabled: updated.isBudgetingEnabled ?? true,
        resetDay: updated.resetDay ?? 1,
        resetDayOverrides: sanitizeResetDayOverrides(
          updated.resetDayOverrides,
          updated.resetDay ?? 1
        ),
      };

      if (userId) {
        localStorage.setItem(getSalaryKey(userId), String(normalized.monthlySalary));
        localStorage.setItem(
          getEnabledKey(userId),
          String(normalized.isBudgetingEnabled)
        );
        localStorage.setItem(getResetDayKey(userId), String(normalized.resetDay));
        localStorage.setItem(
          getResetDayOverridesKey(userId),
          JSON.stringify(normalized.resetDayOverrides)
        );
        queryClient.setQueryData(["budget-settings", userId], normalized);
      }

      setCachedSalary(normalized.monthlySalary);
      setCachedEnabled(normalized.isBudgetingEnabled);
      setCachedResetDay(normalized.resetDay);
      setCachedOverrides(normalized.resetDayOverrides);
      invalidateCycleDependents();
    },
    onError: (_err, _newValues, context) => {
      if (context?.optimistic && context?.previous && userId) {
        queryClient.setQueryData(["budget-settings", userId], context.previous);
        localStorage.setItem(
          getSalaryKey(userId),
          String(context.previous.monthlySalary)
        );
        localStorage.setItem(
          getEnabledKey(userId),
          String(context.previous.isBudgetingEnabled)
        );
        localStorage.setItem(
          getResetDayKey(userId),
          String(context.previous.resetDay ?? 1)
        );
        localStorage.setItem(
          getResetDayOverridesKey(userId),
          JSON.stringify(context.previous.resetDayOverrides ?? {})
        );
      }
    },
    onSettled: (_data, _err, variables) => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ["budget-settings", userId] });
      }
      if (
        variables?.resetDay === undefined &&
        variables?.resetDayOverrides === undefined
      ) {
        invalidateCycleDependents();
      }
    },
  });

  const isBudgetingEnabled =
    data?.isBudgetingEnabled ?? cachedEnabled ?? true;
  const monthlySalary =
    data?.monthlySalary ?? cachedSalary ?? 0;
  const resetDay =
    data?.resetDay ?? cachedResetDay ?? 1;
  const resetDayOverrides = useMemo(
    () =>
      sanitizeResetDayOverrides(
        data?.resetDayOverrides ?? cachedOverrides ?? {},
        resetDay
      ),
    [data?.resetDayOverrides, cachedOverrides, resetDay]
  );
  const overridesKey = useMemo(
    () => serializeOverridesKey(resetDayOverrides),
    [resetDayOverrides]
  );
  const mounted = status !== "loading";

  return {
    isBudgetingEnabled,
    setBudgetingEnabled: (val: boolean) => mutation.mutate({ isBudgetingEnabled: val }),
    monthlySalary,
    setSalary: (val: number) => mutation.mutate({ monthlySalary: val }),
    resetDay,
    resetDayOverrides,
    overridesKey,
    setResetDay: (val: number) => mutation.mutateAsync({ resetDay: val }),
    setResetDayOverrides: (overrides: ResetDayOverrides) =>
      mutation.mutateAsync({ resetDayOverrides: overrides }),
    setCycleSettings: (payload: {
      resetDay?: number;
      resetDayOverrides?: ResetDayOverrides;
    }) => mutation.mutateAsync(payload),
    mounted,
    isLoading: status === "loading" || (isLoading && cachedSalary === null),
  };
}
