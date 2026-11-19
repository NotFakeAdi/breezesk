// Platform and viewport hooks for the editor UI.
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** True on Apple platforms (for ⌘ vs Ctrl labels). Server render assumes non-Mac, then corrects after hydration. */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
}

/** Live `matchMedia` result; `serverValue` is used for the server render and hydration. */
export function useMediaQuery(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
