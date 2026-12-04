"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CalculatorsClient } from "./calculators-client";

export function LeadCalculatorDrawer({
  open,
  onClose,
  leadName,
  leadPhone,
  projectInterest,
  budgetMax,
  budgetMin,
}: {
  open: boolean;
  onClose: () => void;
  leadName: string;
  leadPhone: string;
  projectInterest: string | null;
  budgetMax: number | null;
  budgetMin: number | null;
}) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b bg-card px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold sm:text-lg">
              EMI & Cost Sheet — {leadName}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              Prefilled from {projectInterest || "lead budget"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <CalculatorsClient
            embedded
            prefillBudget={budgetMax || budgetMin}
            prefillProject={projectInterest}
            prefillLeadName={leadName}
            prefillLeadPhone={leadPhone}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
