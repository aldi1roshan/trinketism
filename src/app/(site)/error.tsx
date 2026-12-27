"use client";

import { EmptyShelf } from "@/components/site/empty-shelf";
import { buttonClass } from "@/components/ui/button";

export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14">
      <EmptyShelf title="This shelf is stuck">
        <p>We couldn&apos;t load this page just now. It&apos;s usually temporary.</p>
        <button type="button" onClick={() => { reset(); window.location.reload(); }} className={buttonClass({}, "mt-5")}>Try again</button>
      </EmptyShelf>
    </div>
  );
}
