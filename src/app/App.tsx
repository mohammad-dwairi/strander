import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { I18nProvider } from "react-aria-components";
import { GraphContext } from "../components/diagram/Diagram";
import { useKeys } from "../components/keymap/useKeys";
import { drawGraph } from "../features/canvas/GraphPicture";
import { closeWindow } from "../ipc/commands";
import { useContextMenu } from "./useContextMenu";
import { usePressAfterDrag } from "./usePressAfterDrag";
import { useRefusedDrops } from "./useRefusedDrops";
import { Window } from "./Window";
import { WindowError } from "./WindowError";

/** The core is on this Mac, so a call never waits for a network, and trying a failed read again changes nothing. */
const createCache = () =>
  new QueryClient({
    defaultOptions: {
      queries: { networkMode: "always", retry: false },
      mutations: { networkMode: "always" },
    },
  });

export function App() {
  const [cache] = useState(createCache);
  // Here, so that they hold also while an error stands in for the window.
  useContextMenu();
  useRefusedDrops();
  usePressAfterDrag();
  // Where no tab is open to be closed.
  useKeys({ closeTab: closeWindow }, { isLast: true });
  return (
    <WindowError>
      <I18nProvider locale="en-GB">
        <QueryClientProvider client={cache}>
          <GraphContext value={drawGraph}>
            <Window />
          </GraphContext>
        </QueryClientProvider>
      </I18nProvider>
    </WindowError>
  );
}
