import { useEffect, useState } from "react";
import { closeWindow, isFullScreen, leaveFullScreen } from "../../ipc/commands";
import styles from "./window-controls.module.css";

/** Longer than the Mac takes to leave full screen, which it says only after the window has its last size. */
const SETTLED = 1000;

/** Whether the window fills the screen. The window has another size each time that this changes. */
function useFullScreen() {
  const [isFull, setFull] = useState(false);
  useEffect(() => {
    let isGone = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const isFull = await isFullScreen();
      if (!isGone) setFull(isFull);
    };
    const onResize = () => {
      void ask();
      clearTimeout(timer);
      timer = setTimeout(ask, SETTLED);
    };
    void ask();
    window.addEventListener("resize", onResize);
    return () => {
      isGone = true;
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return isFull;
}

/**
 * The window's red, yellow and green buttons in full screen, where the Mac hides its own until the pointer is at the top.
 * Outside of it the Mac draws them in this place. As the Mac's own, the yellow one does nothing in full screen.
 */
export function WindowControls() {
  if (!useFullScreen()) return null;
  return (
    <span className={styles.controls}>
      <button
        type="button"
        aria-label="Close window"
        className={styles.close}
        onClick={closeWindow}
      >
        <svg aria-hidden viewBox="0 0 12 12">
          <path d="M3.5 3.5l5 5M8.5 3.5l-5 5" />
        </svg>
      </button>
      <button type="button" aria-label="Minimize window" disabled />
      <button
        type="button"
        aria-label="Leave full screen"
        className={styles.zoom}
        onClick={leaveFullScreen}
      >
        <svg aria-hidden viewBox="0 0 12 12">
          <path d="M6.6 2.6v2.8h2.8M5.4 9.4V6.6H2.6" />
        </svg>
      </button>
    </span>
  );
}
