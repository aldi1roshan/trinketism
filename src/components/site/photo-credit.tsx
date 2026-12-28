import type { PhotoCredit } from "@/lib/data/catalog";

const link = "underline underline-offset-2 hover:text-ink";

/** Licensed photos must name their photographer, source and license wherever they are shown large. */
export function CreditLine({ credit }: { credit: PhotoCredit }) {
  return (
    <>
      <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>Photo</a> by {credit.author},{" "}
      <a href={credit.licenseUrl} target="_blank" rel="license noopener noreferrer" className={link}>{credit.license}</a>, cropped
    </>
  );
}
