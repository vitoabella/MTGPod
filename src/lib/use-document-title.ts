import { useEffect } from "react";

/** Keeps the tab's title with the screen it names. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
