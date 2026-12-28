/* global clearTimeout, document, performance, setTimeout, window */
// For the build of the tests alone. A Mac counts a page as hidden and gives it no frames while its window is not on
// screen, such as behind another app in full screen. So the page says that it is visible, and a timer gives the frames that
// do not come.
(() => {
  Object.defineProperty(document, "visibilityState", { get: () => "visible" });
  Object.defineProperty(document, "hidden", { get: () => false });

  const LONGEST_WAIT = 50;
  const request = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const timers = new Map();
  window.requestAnimationFrame = (draw) => {
    const frame = request((time) => {
      clearTimeout(timers.get(frame));
      timers.delete(frame);
      draw(time);
    });
    const late = () => {
      cancel(frame);
      timers.delete(frame);
      draw(performance.now());
    };
    timers.set(frame, setTimeout(late, LONGEST_WAIT));
    return frame;
  };
  window.cancelAnimationFrame = (frame) => {
    clearTimeout(timers.get(frame));
    timers.delete(frame);
    cancel(frame);
  };
})();
