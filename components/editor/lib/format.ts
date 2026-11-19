/** Date/number formatting helpers for the editor UI. Call date helpers on the client only. */

export const numberFormat = new Intl.NumberFormat("en-GB");

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** `YYYY-MM-DDTHH:mm` in local time, for <input type="datetime-local">. */
export function toLocalInputValue(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

/** Parses a datetime-local value as local time. */
export function localInputToDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** e.g. "Europe/London (UTC+00:00)". */
export function timeZoneLabel(at: Date): string {
  let zone = "Local time";
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone || zone;
  } catch {
    /* ignore */
  }
  const offset = -at.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "−";
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${zone} (UTC${sign}${hh}:${mm})`;
}

/** Platform-aware shortcut label: "Mod-Shift-x" → "⌘⇧X" or "Ctrl+Shift+X". */
export function shortcutLabel(spec: string, mac: boolean): string {
  const parts = spec.split("-");
  const key = parts.pop() ?? "";
  const keyLabel =
    key === "ArrowUp" ? "↑" : key === "ArrowDown" ? "↓" : key.length === 1 ? key.toUpperCase() : key;
  const mods = parts.map((m) => {
    if (m === "Mod") return mac ? "⌘" : "Ctrl";
    if (m === "Shift") return mac ? "⇧" : "Shift";
    if (m === "Alt") return mac ? "⌥" : "Alt";
    return m;
  });
  return mac ? [...mods, keyLabel].join("") : [...mods, keyLabel].join("+");
}
