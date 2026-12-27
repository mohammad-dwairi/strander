import { $, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { reload } from "./reload";

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>;
  };
}

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args,
  );

describe("the home pages of the built app", () => {
  const workspaceId = newId();
  const workspace = `Workspace ${workspaceId}`;
  const projectId = newId();
  const name = `Checkout ${newId()}`;
  const enter = () => $("main").$(`button*=${workspace}`).click();
  const project = () =>
    $("main").$(`//*[@role='option'][contains(., '${name}')]`);
  const notes = () => $("main section[aria-label=Announcements]");
  const choose = (name: string) =>
    $(`//*[@role='menuitem'][contains(., '${name}')]`).click();

  /** Another test can have left another panel there. */
  const showContents = async () => {
    const contents = $("button[aria-label=Contents]");
    if ((await contents.getAttribute("aria-pressed")) !== "true")
      await contents.click();
  };

  before(async () => {
    await browser.switchToWindow("main");
    await call("create_workspace", { id: workspaceId, name: workspace });
    // With a second one there is a choice to make.
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name, description: "" },
    });
    await reload();
    await enter();
  });

  it("should keep an announcement at the top of its project after a new start, until it is deleted", async () => {
    await project().click();
    await showContents();
    await $("section[aria-label=Contents] button[aria-label=New]").click();
    await choose("New announcement");
    await $("[role=dialog] input").setValue("Code freeze");
    await $("[role=dialog] textarea").setValue("Only fixes until Monday.");
    await $("[role=dialog]").$("button=Post").click();
    await expect(notes().$("h2")).toHaveText("Code freeze");

    await reload();
    await enter();
    await project().waitForDisplayed();
    // That of a project is not on Home.
    await expect(notes()).not.toExist();
    await project().click();
    await expect(notes().$("h2")).toHaveText("Code freeze");

    await notes().$("button[aria-label=More]").click();
    await choose("Delete…");
    await $("[role=alertdialog], [role=dialog]")
      .$("button=Delete announcement")
      .click();
    await expect(notes()).not.toExist();
  });

  it("should lead to a document that was pinned to Home, also after a new start", async () => {
    await call("create_item", {
      ...{ workspaceId, projectId, id: newId(), folderId: null },
      details: {
        title: "Release notes",
        content: { kind: "document", text: "All of it.", screens: "headings" },
      },
    });
    await reload();
    await enter();
    await project().click();
    await showContents();
    await $("//*[@role='row'][contains(., 'Release notes')]").click();
    await $("main button[aria-label=More]").click();
    await choose("Pin to Home");
    await reload();
    await enter();

    await $("main section[aria-label=Pinned]").$("button*=Release").click();

    await expect($("main [contenteditable=true]")).toHaveText("All of it.");
  });
});
