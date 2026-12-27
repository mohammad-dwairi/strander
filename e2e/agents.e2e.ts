import { mkdirSync } from "node:fs";
import { $, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { AiApp } from "./aiApp";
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

/** Keeps what the window shows, for a person who looks at the run when `STRANDER_E2E_PICTURES` names a folder. */
async function picture(name: string) {
  const folder = process.env.STRANDER_E2E_PICTURES;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await browser.pause(300);
  await browser.saveScreenshot(`${folder}/${name}.png`);
}

describe("an AI app that uses the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const planId = newId();
  const name = `Agents ${workspaceId}`;
  const app = new AiApp();
  const activity = () => $("section[aria-label='Activity']");
  const card = () => $("section[aria-label='Claude Code']");

  before(async () => {
    await browser.switchToWindow("main");
    await browser.setWindowSize(1440, 900);
    await call("create_workspace", { id: workspaceId, name });
    // With a second one there is a choice to make.
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      ...{ workspaceId, id: projectId },
      details: { name: "Checkout speed", description: "" },
    });
    const decision = {
      title: "Send receipts after the answer",
      ...{ why: "Nobody waits for one.", insteadOf: "" },
    };
    const content = {
      ...{ kind: "plan", goal: "Every checkout answers in 400 ms." },
      ...{ approach: "Make the calls once, together.", decisions: [decision] },
      ...{ steps: ["Price the basket", "Look up taxes"], openQuestions: "" },
    };
    await call("create_item", {
      ...{ workspaceId, projectId, id: planId, folderId: null },
      details: { title: "Answer in under 400 ms", content },
    });
    await call("turn_agent_access", { isOn: false });
    await call("forget_agent", { app: "Claude Code" });
    await reload();
    await $("main").$(`button*=${name}`).click();
    await $("main")
      .$("//*[@role='option'][contains(., 'Checkout speed')]")
      .click();
    // An earlier run can have left another panel there.
    const contents = $("button[aria-label=Contents]");
    if ((await contents.getAttribute("aria-pressed")) !== "true")
      await contents.click();
    await $("//*[@role='row'][contains(., 'Answer in under 400 ms')]").click();
  });

  after(async () => {
    app.end();
    await call("turn_agent_access", { isOn: false });
  });

  it("should be let in by the person, once AI access is on", async () => {
    await $("header button[aria-label=Settings]").click();
    await $("//*[@role='menuitem'][contains(., 'AI access')]").click();
    await $("//label[.//*[@role='switch']]").click();
    await expect($("code")).toHaveText(
      expect.stringMatching(
        /^claude mcp add .* strander[a-z-]*-e2e -- /,
      ) as unknown as string,
    );
    await picture("access");
    await $("button=Done").click();

    await app.greet("claude-code");
    const context = app.do("get_context", {});
    await expect($("[role=alertdialog] h2")).toHaveText(
      "Let “Claude Code” use Strander?",
    );
    await picture("approval");
    await $("button=Allow").click();

    expect(JSON.stringify(await context)).toContain(planId);
  });

  it("should be seen while it writes, and have that undone", async () => {
    const plan = await app.do("read_item", { id: planId });
    await app.do("report_status", {
      ...{ status: "working", summary: "Adds the open connection." },
      about: planId,
    });
    await app.do("change_plan", {
      ...{ id: planId, revision: plan.revision },
      approach:
        "Make the calls once, together. Keep the connection to the provider open.",
      steps: ["Price the basket", "Keep one connection open", "Look up taxes"],
    });

    const written = $("//li[.//textarea][@data-fresh='true']");
    await expect(written.$("textarea")).toHaveValue("Keep one connection open");
    await expect($("main article")).toHaveText(
      expect.stringMatching(/Claude Code, \d\d:\d\d/) as unknown as string,
    );
    // An earlier run can have left it open.
    if (!(await activity().isExisting()))
      await $("header button[data-state]").click();
    await expect(card()).toHaveText(
      expect.stringContaining("Working") as unknown as string,
    );
    await picture("working");
    await activity().$("button=Show changes").click();
    await expect($("(//section[@aria-label='After'])[2]")).toHaveText(
      expect.stringContaining("Added") as unknown as string,
    );
    await picture("changes");
    await activity().$("button=Undo").click();
    await expect(activity().$("button=Redo")).toBeDisplayed();

    await $("nav[aria-label=Tabs]").$("button=Answer in under 400 ms").click();
    await expect(written).not.toBeExisting();
  });

  it("should say on the card of a ticket that it moved it", async () => {
    const tracker = { workspaceId, projectId, id: newId() };
    await call("create_tracker", {
      ...{ tracker, key: "PAY" },
      details: { name: "Payments", usesSprints: false },
    });
    await app.do("create_ticket", {
      ...{ tracker: tracker.id, kind: "story", priority: "high" },
      title: "Price the whole basket in one request",
      criteria: ["One request for each basket"],
    });
    await app.do("change_ticket", { ticket: "PAY-1", column: "Doing" });

    const entry = activity().$("button*=Moved PAY-1 to Doing");
    await entry.waitForDisplayed();
    await $("button[aria-label=Trackers]").click();
    await $("section[aria-label=Trackers]").$("button*=Payments").click();
    const moved = $("main button[data-agent]");
    await expect(moved).toHaveText(
      expect.stringMatching(/Moved by Claude Code/) as unknown as string,
    );
    await browser.execute(
      () => (document.documentElement.dataset.theme = "light"),
    );
    await picture("ticket-light");
    await browser.execute(
      () => (document.documentElement.dataset.theme = "dark"),
    );
    await $("button[aria-label=Contents]").click();
  });

  it("should draw on a canvas that is open, and have that undone", async () => {
    const { id } = await app.do("create_canvas", {
      ...{ project: projectId, title: "How checkout works" },
      diagram: [
        "flowchart TD",
        "  basket[Price the basket] --> paid{Paid?}",
        "  paid -->|no| again[Try once more] --> paid",
      ].join("\n"),
    });
    await $("//*[@role='row'][contains(., 'How checkout works')]").click();
    const parts = $$("main div[role=group][data-part]");
    await expect(parts).toBeElementsArrayOfSize(3);

    // What it changes right after it created something is a part of that in the list, and this is not.
    await app.do("create_folder", { project: projectId, name: "Diagrams" });
    const read = await app.do("read_item", { id });
    const paid = (read.parts as { id: string; text: string }[]).find(
      ({ text }) => text === "Paid?",
    )!;
    await app.do("change_canvas", {
      ...{ id, revision: read.revision },
      add_parts: [
        { key: "after", kind: "group", text: "After the answer" },
        ...["Send the receipt", "Tell the store"].map((text, at) => ({
          ...{ key: `step${at}`, kind: "process", text, group: "after" },
          color: "green",
        })),
      ],
      add_lines: [
        { from: paid.id, to: "step0", label: "yes" },
        { from: "step0", to: "step1" },
      ],
    });

    await expect(parts).toBeElementsArrayOfSize(6);
    const marked = $$("main div[role=group][data-part][data-agent]");
    await expect(marked).toBeElementsArrayOfSize(3);
    await picture("canvas");
    await browser.execute(
      () => (document.documentElement.dataset.theme = "light"),
    );
    await picture("canvas-light");
    await browser.execute(
      () => (document.documentElement.dataset.theme = "dark"),
    );
    await activity().$("button=Show changes").click();
    await expect($$("section[aria-label='After']")[0]).toHaveText(
      expect.stringContaining("Step: Send the receipt") as unknown as string,
    );
    await picture("canvas-changes");
    await activity()
      .$(
        "button[aria-label^='Undo: Changed'][aria-label$='How checkout works']",
      )
      .click();
    await expect(
      activity().$(
        "button[aria-label^='Redo'][aria-label$='How checkout works']",
      ),
    ).toBeDisplayed();
    await $("nav[aria-label=Tabs]").$("button=How checkout works").click();
    await expect(parts).toBeElementsArrayOfSize(3);
    await expect(marked).toBeElementsArrayOfSize(0);
  });

  it("should get the answer of the person", async () => {
    const answer = app.do("ask_person", {
      question: "How often should checkout try again after a timeout?",
      choices: ["Once", "Twice, with a pause between", "Never"],
    });
    const choice = card().$("button=Twice, with a pause between");
    await choice.waitForDisplayed();
    await picture("question");
    await choice.click();

    expect((await answer).answer).toBe("Twice, with a pause between");

    const summary = "Added a step for the open connection.";
    await app.do("report_status", { status: "finished", summary });
    await expect(card()).toHaveText(
      expect.stringContaining("Finished") as unknown as string,
    );
    await picture("finished");
  });

  it("should show a team at work on a tracker that it created", async () => {
    const { id, columns } = await app.do("create_tracker", {
      ...{ project: projectId, name: "Payments", key: "TEAM" },
      uses_sprints: false,
    });
    for (const title of ["Pay by card", "Send receipts", "Refund an order"])
      await app.do("create_ticket", { tracker: id, kind: "task", title });
    await app.do("claim_ticket", { ticket: "TEAM-1", agent: "Builder" });
    await app.do("claim_ticket", { ticket: "TEAM-2", agent: "Tester" });
    await activity()
      .$("//button[contains(., 'Payments')][contains(., 'Created')]")
      .click();

    await expect($("main").$("button*=Pay by card")).toHaveText(
      expect.stringContaining(
        "Claude Code (Builder) has it",
      ) as unknown as string,
    );
    await expect(
      $("section[aria-label='Claude Code (Tester)']"),
    ).toBeDisplayed();
    await picture("team");
    const done = (columns as { name: string }[]).at(-1)!.name;
    await app.do("change_ticket", {
      ...{ ticket: "TEAM-1", column: done, agent: "Builder" },
    });
    await expect($("main").$("button*=Pay by card")).not.toHaveText(
      expect.stringContaining("has it") as unknown as string,
    );
  });
});
