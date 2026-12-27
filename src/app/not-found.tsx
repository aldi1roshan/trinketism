import Link from "next/link";
import { EmptyShelf } from "@/components/site/empty-shelf";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14">
      <EmptyShelf title="That trinket isn't here">
        <p>It may have found a new home, or the link has changed.</p>
        <Link href="/catalog" className={buttonClass({}, "mt-5")}>Browse the collection</Link>
      </EmptyShelf>
    </div>
  );
}
