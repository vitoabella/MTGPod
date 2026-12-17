import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/**
 * The width of an element's box, in whole CSS pixels, kept up to date as the
 * element or the window changes size. It reads 0 until the element is laid
 * out. A pixel picture uses it to pick a whole number of pixels per cell, so
 * its cells stay square at every width.
 */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => setWidth(Math.floor(element.clientWidth));
    update();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
