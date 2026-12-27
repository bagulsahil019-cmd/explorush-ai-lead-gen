"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Users,
  Globe,
  Sparkles,
  CheckSquare,
  Megaphone,
  BarChart3,
  Settings,
  Menu,
  X,
  FlaskConical,
  Rocket,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import { ToastContainer } from "@/components/ui/Toast";
import { ProspectDetailDrawer } from "@/components/prospects/ProspectDetailDrawer";

const NAV_SECTIONS = [
  {
    label: "Start",
    items: [{ href: "/", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Lead Workflow",
    items: [
      { href: "/find-leads", label: "Find Leads", icon: Search, step: "1" },
      { href: "/audits", label: "Website Audits", icon: Globe, step: "2" },
      {
        href: "/email-generator",
        label: "AI Email Generator",
        icon: Sparkles,
        step: "3",
      },
      {
        href: "/approvals",
        label: "Approval Queue",
        icon: CheckSquare,
        step: "4",
      },
      { href: "/prospects", label: "Prospects CRM", icon: Users },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/campaigns", label: "Campaigns", icon: Megaphone },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "System",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

const NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { state, aiStatus, hydrated } = useApp();

  const pendingApprovals = hydrated
    ? state.drafts.filter(
        (d) =>
          d.status === "Pending Approval" ||
          d.status === "Draft" ||
          d.status === "Approved"
      ).length
    : 0;
  const newLeadsCount = hydrated
    ? state.prospects.filter((p) => p.status === "New").length
    : 0;

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-glow transition-transform group-hover:scale-105">
            <Rocket className="h-[18px] w-[18px]" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-bold tracking-tight text-white">
                Explorush
              </span>
              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-blue-300">
                Demo
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              AI Lead Gen Platform
            </p>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto navy-scroll px-3 py-4 space-y-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              {section.label}
            </p>
            {section.items.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              const badgeCount =
                item.href === "/approvals"
                  ? pendingApprovals
                  : item.href === "/prospects"
                  ? newLeadsCount > 0
                    ? newLeadsCount
                    : 0
                  : 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "group relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150",
                    isActive
                      ? "bg-gradient-to-r from-blue-600/25 to-violet-600/15 text-white ring-1 ring-inset ring-blue-500/30 shadow-sm"
                      : "text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        "h-[17px] w-[17px] shrink-0 transition-colors",
                        isActive
                          ? "text-blue-400"
                          : "text-slate-500 group-hover:text-slate-300"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {badgeCount > 0 ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                        item.href === "/approvals"
                          ? "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/30"
                          : "bg-slate-800 text-slate-300"
                      )}
                    >
                      {badgeCount}
                    </span>
                  ) : "step" in item && item.step ? (
                    <span
                      className={cn(
                        "text-[10px] font-semibold rounded px-1.5 py-0.5",
                        isActive
                          ? "bg-blue-500/25 text-blue-200"
                          : "text-slate-600 group-hover:text-slate-400"
                      )}
                    >
                      {item.step}
                    </span>
                  ) : null}
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-gradient-to-b from-blue-400 to-violet-500" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* AI Engine & Demo Status Footer */}
      <div className="p-3.5 border-t border-slate-800/80 space-y-2.5">
        <div className="rounded-xl bg-navy-850 border border-slate-800 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200">
              AI Outreach Engine
            </span>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                aiStatus.geminiConfigured
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : "bg-amber-400"
              )}
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400 leading-snug">
            {aiStatus.geminiConfigured
              ? `Gemini live (${aiStatus.model})`
              : "Template fallback active"}
          </p>
          <Link
            href="/settings"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300"
          >
            View configuration
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex items-center gap-2.5 px-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/30 to-violet-500/30 text-xs font-bold text-white ring-1 ring-white/10">
            {(state.settings.senderName || "E")
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-100">
              {state.settings.senderName}
            </p>
            <p className="truncate text-[10px] text-slate-400">
              {state.settings.senderRole} · Demo Workspace
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Explorush</span>
                <ChevronRight className="h-3 w-3" />
                <span className="font-semibold text-slate-700 truncate">
                  {currentNav.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Interactive Demo · Simulated Audits &amp; Email</span>
            </div>
            <Link
              href="/email-generator"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:from-blue-700 hover:to-violet-700 transition-all"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Email
            </Link>
          </div>
        </header>

        {/* Subtle Demo Mode Notice Banner */}
        {state.settings.showDemoBanner && (
          <div className="border-b border-amber-200/70 bg-amber-50/75 px-4 sm:px-6 lg:px-8 py-2">
            <p className="text-[11px] sm:text-xs text-amber-900 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold">MVP Demo Environment:</span>
              <span>
                All business records, contact emails, website audits, and email sends are simulated locally in your browser. No real emails are ever sent.
              </span>
            </p>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto animate-fade-in">
          {hydrated ? (
            children
          ) : (
            <div className="space-y-5 animate-pulse" aria-busy="true">
              <div className="h-8 w-56 rounded-xl bg-slate-200/80" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-white border border-slate-200/70"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <div className="h-72 xl:col-span-2 rounded-2xl bg-white border border-slate-200/70" />
                <div className="h-72 rounded-2xl bg-white border border-slate-200/70" />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Global Slide-over CRM Drawer */}
      <ProspectDetailDrawer />
      <ToastContainer />
    </div>
  );
}
