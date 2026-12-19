"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CalendarDays,
  CalendarClock,
  Minus,
  Plus,
  Info,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatCycleKey,
  getCycleRange,
  getEffectiveResetDay,
  MONTHS,
  MONTHS_SHORT,
  sanitizeResetDayOverrides,
  type ResetDayOverrides,
} from "@/lib/cycle";

interface PeriodOverrideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  month: number;
  defaultResetDay: number;
  resetDayOverrides: ResetDayOverrides;
  onSave: (nextOverrides: ResetDayOverrides) => Promise<unknown>;
}

function stepDay(prev: number, delta: number): number {
  const next = prev + delta;
  if (next < 1) return 31;
  if (next > 31) return 1;
  return next;
}

export function PeriodOverrideDialog({
  open,
  onOpenChange,
  year,
  month,
  defaultResetDay,
  resetDayOverrides,
  onSave,
}: PeriodOverrideDialogProps) {
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const startKey = formatCycleKey(year, month);
  const nextKey = formatCycleKey(nextYear, nextMonth);

  const [startDay, setStartDay] = useState(() =>
    getEffectiveResetDay(year, month, defaultResetDay, resetDayOverrides)
  );
  const [nextPayday, setNextPayday] = useState(() =>
    getEffectiveResetDay(nextYear, nextMonth, defaultResetDay, resetDayOverrides)
  );
  const [prevOpen, setPrevOpen] = useState(open);
  const [saving, setSaving] = useState(false);

  if (open && !prevOpen) {
    setPrevOpen(true);
    setStartDay(getEffectiveResetDay(year, month, defaultResetDay, resetDayOverrides));
    setNextPayday(
      getEffectiveResetDay(nextYear, nextMonth, defaultResetDay, resetDayOverrides)
    );
  } else if (!open && prevOpen) {
    setPrevOpen(false);
  }

  const draftOverrides = useMemo(() => {
    const next: ResetDayOverrides = { ...resetDayOverrides };
    if (startDay === defaultResetDay) {
      delete next[startKey];
    } else {
      next[startKey] = startDay;
    }
    if (nextPayday === defaultResetDay) {
      delete next[nextKey];
    } else {
      next[nextKey] = nextPayday;
    }
    return sanitizeResetDayOverrides(next, defaultResetDay);
  }, [resetDayOverrides, startDay, nextPayday, defaultResetDay, startKey, nextKey]);

  const previewCurrent = useMemo(
    () => getCycleRange(year, month, defaultResetDay, draftOverrides),
    [year, month, defaultResetDay, draftOverrides]
  );

  const previewNext = useMemo(
    () => getCycleRange(nextYear, nextMonth, defaultResetDay, draftOverrides),
    [nextYear, nextMonth, defaultResetDay, draftOverrides]
  );

  const [, endMonthStr, endDayStr] = previewCurrent.endDate.split("-");
  const endMonthIdx = Math.max(0, Math.min(11, Number(endMonthStr) - 1));
  const endDayNum = Number(endDayStr);
  const endYearStr = previewCurrent.endDate.split("-")[0];

  const isStartModified = startDay !== defaultResetDay;
  const isNextModified = nextPayday !== defaultResetDay;

  const handleSave = async () => {
    try {
      setSaving(true);
      await onSave(draftOverrides);
      if (isStartModified || isNextModified) {
        toast.success(`Rentang periode disesuaikan: ${previewCurrent.label}`);
      } else {
        toast.success(`Periode dikembalikan ke jadwal default (tgl ${defaultResetDay})`);
      }
      onOpenChange(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Gagal menyimpan penyesuaian tanggal gajian";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#10b981]/15 text-[#10b981]">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                Sesuaikan Tanggal Gajian
              </DialogTitle>
              <DialogDescription className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
                Khusus periode {MONTHS[month - 1]} {year} — bulan lain tetap normal
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3.5 py-2">
          {/* Start Boundary Control */}
          <div className="rounded-xl bg-[#f5f5f7] p-3.5 dark:bg-[#2a2a2c]">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#1d1d1f] dark:text-white">
                  Mulai Periode — Gajian {MONTHS[month - 1]} {year}
                </p>
                <p className="text-[11px] text-[#7a7a7a] dark:text-[#cccccc]">
                  {isStartModified
                    ? `Diubah dari default tgl ${defaultResetDay}`
                    : `Default: tgl ${defaultResetDay}`}
                </p>
              </div>
              {isStartModified && (
                <button
                  type="button"
                  onClick={() => setStartDay(defaultResetDay)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#0066cc] hover:bg-blue-50 dark:bg-[#3a3a3c] dark:text-[#2997ff]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setStartDay((p) => stepDay(p, -1))}
                className="h-9 w-9 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Kurangi tanggal mulai periode"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <div className="flex items-baseline gap-1">
                <span className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">Tgl</span>
                <span className="text-3xl font-bold tracking-tight text-[#1d1d1f] dark:text-white">
                  {startDay}
                </span>
                <span className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
                  {MONTHS_SHORT[month - 1]} {year}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setStartDay((p) => stepDay(p, 1))}
                className="h-9 w-9 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Tambah tanggal mulai periode"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Next Payday Boundary Control */}
          <div className="rounded-xl bg-[#f5f5f7] p-3.5 dark:bg-[#2a2a2c]">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#1d1d1f] dark:text-white">
                  Gajian Berikutnya — {MONTHS[nextMonth - 1]} {nextYear}
                </p>
                <p className="text-[11px] text-[#7a7a7a] dark:text-[#cccccc]">
                  Periode ini berakhir {endDayNum} {MONTHS_SHORT[endMonthIdx]} {endYearStr}
                  {isNextModified ? ` (diubah dari tgl ${defaultResetDay})` : ""}
                </p>
              </div>
              {isNextModified && (
                <button
                  type="button"
                  onClick={() => setNextPayday(defaultResetDay)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#0066cc] hover:bg-blue-50 dark:bg-[#3a3a3c] dark:text-[#2997ff]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setNextPayday((p) => stepDay(p, -1))}
                className="h-9 w-9 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Kurangi tanggal gajian berikutnya"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <div className="flex items-baseline gap-1">
                <span className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">Tgl</span>
                <span className="text-3xl font-bold tracking-tight text-[#1d1d1f] dark:text-white">
                  {nextPayday}
                </span>
                <span className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
                  {MONTHS_SHORT[nextMonth - 1]} {nextYear}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setNextPayday((p) => stepDay(p, 1))}
                className="h-9 w-9 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Tambah tanggal gajian berikutnya"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="rounded-lg border border-[#e0e0e0] bg-white p-3.5 dark:border-white/10 dark:bg-[#232325]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#0066cc] dark:text-[#2997ff]">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Pratinjau 2 Periode Terdampak</span>
            </div>

            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7a7a7a] dark:text-[#cccccc]">Periode ini:</span>
                <span className="text-right font-semibold text-[#1d1d1f] dark:text-white">
                  {previewCurrent.label}{" "}
                  <span className="font-normal text-[#7a7a7a] dark:text-[#cccccc]">
                    ({previewCurrent.daysInPeriod} hari)
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7a7a7a] dark:text-[#cccccc]">Periode berikutnya:</span>
                <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                  {previewNext.label}{" "}
                  <span className="font-normal text-[#7a7a7a] dark:text-[#cccccc]">
                    ({previewNext.daysInPeriod} hari)
                  </span>
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-1.5 rounded-md bg-[#f5f5f7] p-2 text-[11px] text-[#7a7a7a] dark:bg-[#2a2a2c] dark:text-[#cccccc]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0066cc]" />
              <p>
                Bulan lainnya tetap mengikuti jadwal default setiap tanggal{" "}
                {defaultResetDay}.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-row justify-end gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="bg-[#0066cc] text-white hover:bg-[#0055b3]"
          >
            {saving ? "Menyimpan..." : "Simpan Penyesuaian"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
