"use client";

import { useEffect, useState } from "react";

/**
 * Live session clock, IST. Renders nothing until mounted — a server-rendered
 * time would guarantee a hydration mismatch and a wrong first frame.
 */
export default function Clock() {
  const [now, setNow] = useState<string | null>(null);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className="tabular-nums text-muted">
      {now ?? "--:--:--"} <span className="text-faint">IST</span>
    </span>
  );
}
