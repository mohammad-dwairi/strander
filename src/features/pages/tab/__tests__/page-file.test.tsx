import { EditorView } from "@codemirror/view";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { expect, it, vi } from "vitest";
import type { Item } from "../../../../ipc/types/item";
import { createWritings } from "../../../../records/item/writing/writings";
import { PageFile } from "../page-file";

const place = { workspaceId: "acme", projectId: null, id: "page" };

const itemOf = (html: string, revision: number): Item => ({
  id: place.id,
  projectId: null,
  folderId: null,
  place: 1,
  revision,
  details: { title: "Load times", content: { kind: "page", html } },
  format: [],
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
});

it("should take what an app writes meanwhile, and keep the cursor", async () => {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  const key = ["item", place.workspaceId, place.projectId, place.id];
  cache.setQueryData(key, itemOf("<p>One</p>\n<p>Two</p>", 1));
  const save = vi.fn();
  const writings = createWritings({ read: vi.fn(), save, discard: vi.fn() });
  render(
    <StrictMode>
      <QueryClientProvider client={cache}>
        <PageFile place={place} writings={writings} />
      </QueryClientProvider>
    </StrictMode>,
  );
  const view = EditorView.findFromDOM(
    await screen.findByRole("textbox", { name: "page.html" }),
  )!;
  act(() => view.dispatch({ selection: { anchor: 14 } }));

  act(
    () => void cache.setQueryData(key, itemOf("<p>First</p>\n<p>Two</p>", 2)),
  );

  await waitFor(() =>
    expect(view.state.doc.toString()).toBe("<p>First</p>\n<p>Two</p>"),
  );
  expect(view.state.selection.main.head).toBe(16);
  expect(save).not.toHaveBeenCalled();
});
