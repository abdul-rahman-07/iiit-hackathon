"use client";

import { DRAFT_WATERMARK, LIMITATION_TEXT, MANDATORY_BADGE } from "@/lib/constants";
import { AppState } from "../types";

interface BoundariesViewProps {
  state: AppState;
}

export function BoundariesView({ state }: BoundariesViewProps) {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-5 space-y-2">
        <div className="text-sm font-semibold text-amber-300">
          {MANDATORY_BADGE} · {DRAFT_WATERMARK}
        </div>
        <p className="text-sm text-amber-100/90 leading-relaxed">
          {LIMITATION_TEXT}
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">
          Assumptions &amp; System Boundaries
        </h3>
        <ul className="space-y-3 text-sm text-slate-300 leading-relaxed list-disc pl-5">
          {state.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
