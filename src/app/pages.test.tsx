import { mockIPC } from "@tauri-apps/api/mocks";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { chooseTheme } from "../components/appearance";
import type { ItemOfPlace } from "../ipc/types/ItemOfPlace";
import { App } from "./App";

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null;

const dates = {
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};
const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`;
const workspace = { id: id("ea1"), revision: 1, name: "Acme", ...dates };
const project = {
  id: id("e01"),
  workspaceId: workspace.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  ...dates,
};
const item = {
  projectId: project.id,
  folderId: null,
  place: 1,
  revision: 3,
  ...dates,
};
const page = { ...item, id: id("e11") };
const notes = { ...item, id: id("e12"), place: 2 };
const HTML = '<h1>Under 400 ms</h1>\n<p class="lead">Measured.</p>';
const address = (theme: string) =>
  `page://localhost/${workspace.id}/${project.id}/${page.id}?theme=${theme}&project=teal&revision=3`;

beforeEach(() => {
  localStorage.clear();
  act(() => chooseTheme("dark"));
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    switch (command) {
      case "list_workspaces":
        return [workspace];
      case "list_projects":
        return [project];
      case "read_last_saved":
        return { at: null };
      case "list_items":
        return [
          { ...page, kind: "page", title: "Load times", linked: [] },
          { ...notes, kind: "document", title: "Notes", linked: [] },
        ];
      case "look_up_record":
        return {
          id: page.id,
          title: "Load times",
          projectId: project.id,
          excerpt: null,
          what: { type: "item", kind: "page" },
        };
      case "read_item":
        return (args as ItemOfPlace).id === page.id
          ? {
              ...page,
              format: [],
              details: {
                title: "Load times",
                content: { kind: "page", html: HTML },
              },
            }
          : {
              ...notes,
              format: [],
              details: {
                title: "Notes",
                content: {
                  kind: "document",
                  text: `[Load times](strander://item/${page.id})`,
                  screens: "headings",
                },
              },
            };
      case "read_git_state":
        return null;
      case "list_folders":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
      case "list_apps":
      case "list_codebases":
      case "list_trackers":
        return [];
    }
  });
});

const user = userEvent.setup();

async function open(name: string) {
  render(<App />);
  await user.click(await screen.findByRole("option", { name: /Checkout/ }));
  await user.click(
    (await screen.findAllByText(name)).find((one) =>
      one.closest("[role=row]"),
    )!,
  );
}

describe("a page of HTML", () => {
  it("should be drawn in a sealed frame, in the theme of the app and the colour of its project", async () => {
    await open("Load times");

    const frame = await screen.findByTitle<HTMLIFrameElement>("Load times");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("src")).toBe(address("dark"));
    expect(screen.queryByText("Under 400 ms")).toBeNull();

    act(() => chooseTheme("light"));
    expect(frame.getAttribute("src")).toBe(address("light"));
  });

  it("should show its file when the person asks, and hide it again", async () => {
    await open("Load times");
    await screen.findByTitle("Load times");
    const choose = async (name: string) => {
      await user.click(screen.getByRole("button", { name: "More" }));
      await user.click(await screen.findByRole("menuitem", { name }));
    };

    await choose("Show file");
    expect(await screen.findByText(/class/)).toBeTruthy();
    expect(screen.queryByTitle("Load times")).toBeNull();

    await choose("Hide file");
    await screen.findByTitle("Load times");
  });

  it("should be a picture in a document, which opens it", async () => {
    await open("Notes");
    const part = await screen.findByRole("region", { name: "Load times" });
    const frame = await within(part).findByTitle("Load times");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.closest("[inert]")).toBeTruthy();

    await user.click(within(part).getByRole("button", { name: "Load times" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Close Load times" }),
      ).toBeTruthy(),
    );
  });
});
