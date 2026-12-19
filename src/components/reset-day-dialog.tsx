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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarDays,
  CalendarClock,
  Minus,
  Plus,
  Info,
  Check,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatCycleKey,
  getCycleRange,
  getCurrentCycle,
  MONTHS,
  MONTHS_SHORT,
  sanitizeResetDayOverrides,
  type ResetDayOverrides,
} from "@/lib/cycle";

interface ResetDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentResetDay: number;
  resetDayOverrides?: ResetDayOverrides;
  onSave: (day: number) => Promise<unknown> | void;
  onSaveOverrides?: (overrides: ResetDayOverrides) => Promise<unknown> | void;
  onSaveCycle?: (payload: {
    resetDay: number;
    resetDayOverrides: ResetDayOverrides;
  }) => Promise<unknown> | void;
}

const PRESETS = [
  { day: 1, label: "Tgl 1" },
  { day: 20, label: "Tgl 20" },
  { day: 23, label: "Tgl 23" },
  { day: 25, label: "Tgl 25" },
  { day: 28, label: "Tgl 28" },
  { day: 30, label: "Tgl 30" },
];

function parseCycleKey(key: string): { year: number; month: number } {
  const [y, m] = key.split("-");
  return { year: Number(y), month: Number(m) };
}

export function ResetDayDialog({
  open,
  onOpenChange,
  currentResetDay,
  resetDayOverrides = {},
  onSave,
  onSaveOverrides,
  onSaveCycle,
}: ResetDayDialogProps) {
  const nowYear = new Date().getFullYear();
  const nowMonth = new Date().getMonth() + 1;

  const [tab, setTab] = useState<"default" | "overrides">("default");
  const [selectedDay, setSelectedDay] = useState(currentResetDay || 1);
  const [draftOverrides, setDraftOverrides] = useState<ResetDayOverrides>({});
  const [formMonth, setFormMonth] = useState(nowMonth);
  const [formYear, setFormYear] = useState(nowYear);
  const [formDay, setFormDay] = useState(currentResetDay || 1);
  const [prevOpen, setPrevOpen] = useState(open);
  const [saving, setSaving] = useState(false);

  const yearOptions = useMemo(() => [nowYear - 1, nowYear, nowYear + 1], [nowYear]);

  if (open && !prevOpen) {
    setPrevOpen(true);
    const safeDay = currentResetDay || 1;
    setSelectedDay(safeDay);
    setDraftOverrides(sanitizeResetDayOverrides(resetDayOverrides, safeDay));
    setTab("default");
    setFormMonth(nowMonth);
    setFormYear(nowYear);
    const existing = resetDayOverrides[formatCycleKey(nowYear, nowMonth)];
    setFormDay(existing ?? safeDay);
  } else if (!open && prevOpen) {
    setPrevOpen(false);
  }

  // Live preview for Default Rutin tab
  const preview = useMemo(() => {
    const now = new Date();
    const cleanOverrides = sanitizeResetDayOverrides(draftOverrides, selectedDay);
    const active = getCurrentCycle(selectedDay, now, cleanOverrides);
    const range = getCycleRange(active.year, active.month, selectedDay, cleanOverrides);

    const nextCycleMonth = active.month === 12 ? 1 : active.month + 1;
    const nextCycleYear = active.month === 12 ? active.year + 1 : active.year;
    const nextRange = getCycleRange(
      nextCycleYear,
      nextCycleMonth,
      selectedDay,
      cleanOverrides
    );
    const [, nextStartMonthStr, nextStartDayStr] = nextRange.startDate.split("-");
    const nextStartMonthIdx = Math.max(0, Math.min(11, Number(nextStartMonthStr) - 1));
    const nextStartDayNum = Number(nextStartDayStr);
    const nextStartYearStr = nextRange.startDate.split("-")[0];

    return {
      activeRange: range,
      nextResetDate: nextRange.startDate,
      nextResetLabel: `${nextStartDayNum} ${MONTHS_SHORT[nextStartMonthIdx]} ${nextStartYearStr}`,
      nextIsOverridden: nextRange.isStartOverridden,
    };
  }, [selectedDay, draftOverrides]);

  // Live preview for Penyesuaian Bulan tab form
  const overrideFormPreview = useMemo(() => {
    const key = formatCycleKey(formYear, formMonth);
    const previewMap: ResetDayOverrides = { ...draftOverrides };
    if (formDay === selectedDay) {
      delete previewMap[key];
    } else {
      previewMap[key] = formDay;
    }
    const clean = sanitizeResetDayOverrides(previewMap, selectedDay);
    const prevMonth = formMonth === 1 ? 12 : formMonth - 1;
    const prevYear = formMonth === 1 ? formYear - 1 : formYear;

    return {
      prevRange: getCycleRange(prevYear, prevMonth, selectedDay, clean),
      currRange: getCycleRange(formYear, formMonth, selectedDay, clean),
    };
  }, [formYear, formMonth, formDay, selectedDay, draftOverrides]);

  const sortedOverrideEntries = useMemo(() => {
    return Object.entries(sanitizeResetDayOverrides(draftOverrides, selectedDay)).sort(
      ([a], [b]) => a.localeCompare(b)
    );
  }, [draftOverrides, selectedDay]);

  const handleStep = (delta: number) => {
    setSelectedDay((prev) => {
      const next = prev + delta;
      if (next < 1) return 31;
      if (next > 31) return 1;
      return next;
    });
  };

  const handleFormStep = (delta: number) => {
    setFormDay((prev) => {
      const next = prev + delta;
      if (next < 1) return 31;
      if (next > 31) return 1;
      return next;
    });
  };

  const handleApplyOverride = () => {
    const key = formatCycleKey(formYear, formMonth);
    const next = { ...draftOverrides };
    if (formDay === selectedDay) {
      delete next[key];
      toast.info(
        `${MONTHS[formMonth - 1]} ${formYear} sama dengan default (tgl ${selectedDay}), tidak perlu penyesuaian.`
      );
    } else {
      next[key] = formDay;
      toast.success(
        `Penyesuaian ${MONTHS[formMonth - 1]} ${formYear} → tgl ${formDay} ditambahkan`
      );
    }
    setDraftOverrides(sanitizeResetDayOverrides(next, selectedDay));
  };

  const handleRemoveOverride = (key: string) => {
    const next = { ...draftOverrides };
    delete next[key];
    setDraftOverrides(next);
  };

  const handleSelectOverrideToEdit = (key: string, day: number) => {
    const { year, month } = parseCycleKey(key);
    setFormYear(year);
    setFormMonth(month);
    setFormDay(day);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const cleanOverrides = sanitizeResetDayOverrides(draftOverrides, selectedDay);

      if (onSaveCycle) {
        await onSaveCycle({ resetDay: selectedDay, resetDayOverrides: cleanOverrides });
      } else {
        await onSave(selectedDay);
        if (onSaveOverrides) {
          await onSaveOverrides(cleanOverrides);
        }
      }

      const overrideCount = Object.keys(cleanOverrides).length;
      const baseMsg =
        selectedDay === 1
          ? "Siklus statistik diatur ke tanggal 1 (Awal bulan)"
          : `Siklus statistik diatur ke setiap tanggal ${selectedDay}`;
      toast.success(
        overrideCount > 0 ? `${baseMsg} (${overrideCount} penyesuaian bulan)` : baseMsg
      );
      onOpenChange(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan siklus";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const canManageOverrides = Boolean(onSaveCycle || onSaveOverrides);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#10b981]/15 text-[#10b981]">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                Tanggal Reset Statistik
              </DialogTitle>
              <DialogDescription className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
                Atur jadwal gajian rutin & penyesuaian bulan tertentu
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {canManageOverrides && (
          <div className="flex rounded-lg bg-[#f5f5f7] p-1 dark:bg-[#2a2a2c]">
            <button
              type="button"
              onClick={() => setTab("default")}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                tab === "default"
                  ? "bg-white text-[#1d1d1f] shadow-2xs dark:bg-[#3a3a3c] dark:text-white"
                  : "text-[#7a7a7a] dark:text-[#cccccc]"
              }`}
            >
              Default Rutin
            </button>
            <button
              type="button"
              onClick={() => setTab("overrides")}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                tab === "overrides"
                  ? "bg-white text-[#1d1d1f] shadow-2xs dark:bg-[#3a3a3c] dark:text-white"
                  : "text-[#7a7a7a] dark:text-[#cccccc]"
              }`}
            >
              Penyesuaian Bulan
              {sortedOverrideEntries.length > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0066cc] px-1 text-[10px] font-semibold text-white">
                  {sortedOverrideEntries.length}
                </span>
              )}
            </button>
          </div>
        )}

        {tab === "default" ? (
          <div className="space-y-4 py-2">
            {/* Stepper Input */}
            <div className="flex items-center justify-between rounded-xl bg-[#f5f5f7] p-4 dark:bg-[#2a2a2c]">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handleStep(-1)}
                className="h-10 w-10 shrink-0 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Kurang satu hari"
              >
                <Minus className="h-4 w-4" />
              </Button>

              <div className="text-center">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#7a7a7a] dark:text-[#cccccc]">
                  Setiap Tanggal
                </span>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-4xl font-bold tracking-tight text-[#1d1d1f] dark:text-white">
                    {selectedDay}
                  </span>
                  <span className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
                    tiap bulan
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handleStep(1)}
                className="h-10 w-10 shrink-0 rounded-full bg-white dark:bg-[#3a3a3c]"
                aria-label="Tambah satu hari"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {/* Quick Presets */}
            <div>
              <p className="mb-2 text-xs font-medium text-[#7a7a7a] dark:text-[#cccccc]">
                Pilihan Cepat
              </p>
              <div className="grid grid-cols-3 gap-2">
                {PRESETS.map((p) => {
                  const isActive = selectedDay === p.day;
                  return (
                    <button
                      key={p.day}
                      type="button"
                      onClick={() => setSelectedDay(p.day)}
                      className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-[#0066cc] text-white shadow-sm"
                          : "bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed] dark:bg-[#2a2a2c] dark:text-white dark:hover:bg-[#333336]"
                      }`}
                    >
                      {isActive && <Check className="h-3 w-3 shrink-0" />}
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="rounded-lg border border-[#e0e0e0] bg-white p-3.5 dark:border-white/10 dark:bg-[#232325]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#0066cc] dark:text-[#2997ff]">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Pratinjau Siklus Keuangan</span>
              </div>

              <div className="mt-2.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#7a7a7a] dark:text-[#cccccc]">
                    Periode aktif saat ini:
                  </span>
                  <span className="text-right font-semibold text-[#1d1d1f] dark:text-white">
                    {preview.activeRange.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#7a7a7a] dark:text-[#cccccc]">
                    Reset statistik berikutnya:
                  </span>
                  <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {preview.nextResetLabel}
                    {preview.nextIsOverridden ? " (Disesuaikan)" : ""}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-1.5 rounded-md bg-[#f5f5f7] p-2 text-[11px] text-[#7a7a7a] dark:bg-[#2a2a2c] dark:text-[#cccccc]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0066cc]" />
                <p>
                  {selectedDay === 1
                    ? "Statistik pengeluaran dihitung per bulan kalender (tanggal 1 s.d. akhir bulan)."
                    : `Transaksi mulai tanggal ${selectedDay} dihitung dalam siklus berjalan. Transaksi sebelum tanggal ${selectedDay} masuk ke siklus sebelumnya.`}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Add / Edit Month Override Form */}
            <div className="space-y-3 rounded-xl bg-[#f5f5f7] p-3.5 dark:bg-[#2a2a2c]">
              <p className="text-xs font-semibold text-[#1d1d1f] dark:text-white">
                Tambah / Ubah Tanggal Gajian Bulan Tertentu
              </p>

              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={String(formMonth)}
                  onValueChange={(v) => {
                    const nextM = Number(v);
                    setFormMonth(nextM);
                    const existing = draftOverrides[formatCycleKey(formYear, nextM)];
                    setFormDay(existing ?? selectedDay);
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-[#3a3a3c]">
                    <SelectValue placeholder="Pilih bulan" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((mName, idx) => (
                      <SelectItem key={mName} value={String(idx + 1)}>
                        {mName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={String(formYear)}
                  onValueChange={(v) => {
                    const nextY = Number(v);
                    setFormYear(nextY);
                    const existing = draftOverrides[formatCycleKey(nextY, formMonth)];
                    setFormDay(existing ?? selectedDay);
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-[#3a3a3c]">
                    <SelectValue placeholder="Pilih tahun" />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 dark:bg-[#3a3a3c]">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => handleFormStep(-1)}
                  className="h-8 w-8 rounded-full"
                  aria-label="Kurangi tanggal gajian"
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <div className="text-center">
                  <span className="block text-[10px] uppercase tracking-wider text-[#7a7a7a] dark:text-[#cccccc]">
                    Gajian {MONTHS_SHORT[formMonth - 1]} {formYear}
                  </span>
                  <span className="text-2xl font-bold text-[#1d1d1f] dark:text-white">
                    Tgl {formDay}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => handleFormStep(1)}
                  className="h-8 w-8 rounded-full"
                  aria-label="Tambah tanggal gajian"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="space-y-1 rounded-lg bg-white/80 p-2.5 text-[11px] dark:bg-[#232325]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#7a7a7a] dark:text-[#cccccc]">
                    Periode sebelumnya:
                  </span>
                  <span className="font-medium text-[#1d1d1f] dark:text-white">
                    {overrideFormPreview.prevRange.label} (
                    {overrideFormPreview.prevRange.daysInPeriod} hr)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#7a7a7a] dark:text-[#cccccc]">
                    Periode {MONTHS_SHORT[formMonth - 1]} {formYear}:
                  </span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    {overrideFormPreview.currRange.label} (
                    {overrideFormPreview.currRange.daysInPeriod} hr)
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleApplyOverride}
                className="w-full bg-white text-xs font-medium text-[#0066cc] hover:bg-blue-50 dark:bg-[#3a3a3c] dark:text-[#2997ff]"
              >
                Terapkan ke Daftar Penyesuaian
              </Button>
            </div>

            {/* Active Overrides List */}
            <div>
              <p className="mb-2 text-xs font-medium text-[#7a7a7a] dark:text-[#cccccc]">
                Daftar Bulan yang Disesuaikan
              </p>
              {sortedOverrideEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#e0e0e0] px-3 py-4 text-center text-xs text-[#7a7a7a] dark:border-white/10 dark:text-[#cccccc]">
                  Belum ada penyesuaian. Semua bulan memakai tanggal default ({selectedDay}
                  ).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {sortedOverrideEntries.map(([key, day]) => {
                    const { year, month } = parseCycleKey(key);
                    const prevM = month === 1 ? 12 : month - 1;
                    const prevY = month === 1 ? year - 1 : year;
                    const prevRange = getCycleRange(
                      prevY,
                      prevM,
                      selectedDay,
                      draftOverrides
                    );
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#e0e0e0] bg-white px-3 py-2 dark:border-white/10 dark:bg-[#232325]"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectOverrideToEdit(key, day)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-xs font-semibold text-[#1d1d1f] dark:text-white">
                            {MONTHS[month - 1]} {year} → Tgl {day}
                          </p>
                          <p className="truncate text-[11px] text-[#7a7a7a] dark:text-[#cccccc]">
                            {MONTHS_SHORT[prevM - 1]} berakhir {prevRange.endDate}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveOverride(key)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#7a7a7a] transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                          aria-label={`Hapus penyesuaian ${MONTHS[month - 1]} ${year}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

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
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

