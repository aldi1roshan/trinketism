import { type RefObject, useLayoutEffect } from "react";

/**
 * Next keeps recently visited pages mounted but hidden. A modal dialog left open
 * on a hidden page would keep the visible page inert, so close it on the way out.
 */
export function useCloseOnHide(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, [ref]);
}
