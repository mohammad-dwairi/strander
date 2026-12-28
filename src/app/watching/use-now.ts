import { useEffect, useState } from "react";

const MINUTE = 60_000;

/** The time, to the minute, so that the day on screen changes at midnight and after the Mac slept. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, MINUTE);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return now;
}
