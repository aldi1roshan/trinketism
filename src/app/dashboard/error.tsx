"use client";

import { buttonClass } from "@/components/ui/button";

export default function DashboardError({ error }: { error: Error & { digest?: string } }) {
  return (
    <div role="alert" className="rounded-lg border border-line bg-paper p-8 text-center">
      <h1 className="text-xl">This page couldn&apos;t load</h1>
      <p className="mt-2 text-ink-soft">Your data is safe. This is usually a brief connection problem.</p>
      {error.digest && <p className="mt-1 text-sm text-ink-soft">Reference: {error.digest}</p>}
      <button type="button" onClick={() => window.location.reload()} className={buttonClass({}, "mt-5")}>Reload page</button>
    </div>
  );
}
