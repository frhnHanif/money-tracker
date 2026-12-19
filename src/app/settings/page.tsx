"use client";

import { useState, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Wallet,
  Tag,
  Target,
  Upload,
  FileText,
  Bell,
  LogOut,
  ChevronRight,
  Lock,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { usePinLock } from "@/contexts/pin-lock-context";
import { PinSettingsDialog } from "@/components/pin-settings-dialog";
import { useBudgetSettings } from "@/hooks/use-budget-settings";
import { ResetDayDialog } from "@/components/reset-day-dialog";

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 ml-1 text-[11px] font-medium uppercase tracking-wide text-[#7a7a7a] dark:text-[#cccccc]">
        {label}
      </p>
      <div className="divide-y divide-[#f0f0f0] overflow-hidden rounded-lg bg-white ring-1 ring-[#f0f0f0] dark:divide-white/10 dark:bg-[#272729] dark:ring-white/10">
        {children}
      </div>
    </div>
  );
}

function Row({
  icon: Icon,
  color,
  title,
  href,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  title: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[#f5f5f7] dark:hover:bg-[#2a2a2c]"
    >
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: color + "18" }}
      >
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[#1d1d1f] dark:text-white">
        {title}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#7a7a7a] dark:text-[#cccccc]" />
    </Link>
  );
}

function ReminderRow() {
  const [enabled, setEnabled] = useState(false);
  const [time, setTime] = useState("20:00");

  useEffect(() => {
    const saved = localStorage.getItem("reminderEnabled");
    const savedTime = localStorage.getItem("reminderTime");
    if (saved !== null) setEnabled(saved === "true");
    if (savedTime) setTime(savedTime);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    localStorage.setItem("reminderEnabled", String(next));
    if (next) {
      toast.success("Pengingat recap diaktifkan");
    }
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value;
    setTime(newTime);
    localStorage.setItem("reminderTime", newTime);
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f59e0b]/18">
          <Bell className="h-4 w-4 text-[#f59e0b]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-[#1d1d1f] dark:text-white">
            Pengingat Recap
          </p>
          {enabled && (
            <p className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
              Setiap hari pukul {time}
            </p>
          )}
        </div>
        <button
          onClick={toggle}
          type="button"
          aria-label="Aktifkan pengingat"
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
            enabled ? "bg-[#0066cc]" : "bg-[#e0e0e0] dark:bg-[#3a3a3c]"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow ring-0 transition-transform duration-200 ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
      {enabled && (
        <div className="flex items-center justify-between px-4 py-3">
          <Label className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
            Jam pengingat (24h)
          </Label>
          <Input
            type="time"
            value={time}
            onChange={handleTimeChange}
            className="h-8 w-32 text-sm"
            step="60"
          />
        </div>
      )}
    </>
  );
}

function ProfileRow() {
  const { data: session } = useSession();
  const name = session?.user?.name || "User";
  const image = session?.user?.image || null;

  return (
    <Link
      href="/settings/profile"
      className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[#f5f5f7] dark:hover:bg-[#2a2a2c]"
    >
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#0066cc]/10 dark:bg-[#2997ff]/15">
        {image ? (
          <Image
            src={image}
            alt={name}
            fill
            sizes="40px"
            className="object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-[#0066cc] dark:text-[#2997ff]">
            {name.charAt(0)?.toUpperCase() || "U"}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-[#1d1d1f] dark:text-white">
          {name}
        </p>
        <p className="truncate text-xs text-[#7a7a7a] dark:text-[#cccccc]">
          {session?.user?.email || ""}
        </p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#7a7a7a] dark:text-[#cccccc]" />
    </Link>
  );
}

function PinRow({ onClick }: { onClick: () => void }) {
  const { pinEnabled } = usePinLock();

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#f5f5f7] dark:hover:bg-[#2a2a2c]"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#16a34a]/18">
        <Lock className="h-4 w-4 text-[#16a34a]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-[#1d1d1f] dark:text-white">
          Kunci PIN Aplikasi
        </p>
        <p className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
          {pinEnabled ? "Aktif saat buka aplikasi" : "Nonaktif"}
        </p>
      </div>
      <span
        className={`mr-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
          pinEnabled
            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            : "bg-[#f0f0f0] text-[#7a7a7a] dark:bg-[#3a3a3c] dark:text-[#cccccc]"
        }`}
      >
        {pinEnabled ? "Aktif" : "Mati"}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#7a7a7a] dark:text-[#cccccc]" />
    </button>
  );
}

function ResetDayRow({
  onClick,
  resetDay,
  overrideCount,
}: {
  onClick: () => void;
  resetDay: number;
  overrideCount: number;
}) {
  const subtitle =
    resetDay === 1
      ? "Awal bulan (Tanggal 1)"
      : `Setiap tanggal ${resetDay} (Gajian)`;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#f5f5f7] dark:hover:bg-[#2a2a2c]"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10b981]/18">
        <CalendarClock className="h-4 w-4 text-[#10b981]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-[#1d1d1f] dark:text-white">
          Tanggal Reset Statistik
        </p>
        <p className="text-xs text-[#7a7a7a] dark:text-[#cccccc]">
          {overrideCount > 0 ? `${subtitle} • ${overrideCount} bulan disesuaikan` : subtitle}
        </p>
      </div>
      <span className="mr-1 rounded-full bg-[#f0f0f0] px-2 py-0.5 text-[11px] font-medium text-[#1d1d1f] dark:bg-[#3a3a3c] dark:text-[#cccccc]">
        Tgl {resetDay}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#7a7a7a] dark:text-[#cccccc]" />
    </button>
  );
}

export default function SettingsPage() {
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const { resetDay, resetDayOverrides, setResetDay, setCycleSettings } =
    useBudgetSettings();
  const overrideCount = Object.keys(resetDayOverrides).length;

  return (
    <AppShell>
      <div className="space-y-6 pb-4">
        <Section label="Profil">
          <ProfileRow />
        </Section>

        <Section label="Keamanan">
          <PinRow onClick={() => setPinDialogOpen(true)} />
        </Section>

        <Section label="Keuangan">
          <Row icon={Wallet} color="#0066cc" title="Akun & Rekening" href="/settings/accounts" />
          <Row icon={Tag} color="#8b5cf6" title="Kategori" href="/settings/categories" />
          <Row icon={Target} color="#f59e0b" title="Budget Bulanan" href="/settings/budgets" />
          <ResetDayRow
            onClick={() => setResetDialogOpen(true)}
            resetDay={resetDay}
            overrideCount={overrideCount}
          />
        </Section>

        <Section label="Data">
          <Row icon={FileText} color="#10b981" title="Generate Report & Export PDF" href="/settings/report" />
          <Row icon={Upload} color="#06b6d4" title="Import CSV" href="/settings/import" />
        </Section>

        <Section label="Lainnya">
          <ReminderRow />
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30">
              <LogOut className="h-4 w-4 text-red-500 dark:text-red-400" />
            </div>
            <span className="text-[15px] font-medium text-red-500 dark:text-red-400">
              Keluar
            </span>
          </button>
        </Section>
      </div>

      <PinSettingsDialog
        open={pinDialogOpen}
        onOpenChange={setPinDialogOpen}
      />

      <ResetDayDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        currentResetDay={resetDay}
        resetDayOverrides={resetDayOverrides}
        onSave={setResetDay}
        onSaveCycle={setCycleSettings}
      />
    </AppShell>
  );
}