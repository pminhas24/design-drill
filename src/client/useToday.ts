import { useEffect, useState } from "react";
import { dayKeyOf, type DayKey } from "../shared/daily.js";

const CHECK_EVERY_MS = 30_000;

/** Today's date, kept current while the page stays open and when the tab comes back into view. */
export function useToday(): DayKey {
  const [today, setToday] = useState(() => dayKeyOf(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKeyOf(new Date()));
    // Background tabs and sleeping laptops pause timers, so also check on return.
    const timer = setInterval(check, CHECK_EVERY_MS);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
