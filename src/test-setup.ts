import { clearMocks } from "@tauri-apps/api/mocks";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // Without it, the commands one test mocks would answer the next. A test that runs in Node has no window to clear.
  if (typeof window === "object") clearMocks();
});
