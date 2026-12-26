import { browser, expect } from "@wdio/globals";

/** Loads `url` in the page as `kind` and returns the directive that refused it. */
function load(kind: "img" | "script" | "iframe" | "fetch", url: string) {
  return browser.execute(
    async (kind, url) => {
      const refused = new Promise<string>((resolve) => {
        document.addEventListener(
          "securitypolicyviolation",
          (event) => resolve(event.violatedDirective),
          { once: true },
        );
      });
      const allowed = new Promise<string>((resolve) => {
        setTimeout(() => resolve("nothing refused it"), 1000);
      });
      if (kind === "fetch") {
        fetch(url).catch(() => {});
        return Promise.race([refused, allowed]);
      }
      const element = document.createElement(kind);
      element.src = url;
      document.body.append(element);
      const answer = await Promise.race([refused, allowed]);
      element.remove();
      return answer;
    },
    kind,
    url,
  );
}

/** Styles an element of the page, as `way` says, and returns whether the style applied. */
function applyStyle(way: "with the nonce" | "without the nonce" | "as text") {
  return browser.execute((way) => {
    const probe = document.createElement("div");
    const style = document.createElement("style");
    if (way === "as text") {
      probe.setAttribute("style", "outline-color: rgb(1, 2, 3)");
    } else {
      probe.id = "style-probe";
      style.textContent = "#style-probe { outline-color: rgb(1, 2, 3) }";
    }
    if (way === "with the nonce") {
      style.nonce = document.querySelector<HTMLMetaElement>(
        'meta[property="csp-nonce"]',
      )!.nonce;
    }
    document.body.append(probe, style);
    const applied = getComputedStyle(probe).outlineColor === "rgb(1, 2, 3)";
    probe.remove();
    style.remove();
    return applied;
  }, way);
}

describe("the content policy of the built app", () => {
  before(() => browser.switchToWindow("main"));

  it("should not run an inline script", async () => {
    const ran = await browser.execute(() => {
      const script = document.createElement("script");
      script.textContent = "document.title = 'inline script'";
      document.body.append(script);
      script.remove();
      return document.title === "inline script";
    });

    expect(ran).toBe(false);
  });

  it("should not evaluate text as code", async () => {
    const result = await browser.execute(() => {
      try {
        return (0, eval)("'evaluated'") as string;
      } catch (error) {
        return (error as Error).name;
      }
    });

    expect(result).toBe("EvalError");
  });

  for (const [kind, directive] of [
    ["img", "img-src"],
    ["script", "script-src-elem"],
    ["iframe", "frame-src"],
    ["fetch", "connect-src"],
  ] as const) {
    for (const scheme of ["http", "https"]) {
      it(`should refuse an ${scheme} address as ${kind}`, async () => {
        // A name that never resolves, so that nothing is sent anywhere even when the policy lets it through.
        const refusedBy = await load(kind, `${scheme}://web.invalid/`);

        expect(refusedBy).toBe(directive);
      });
    }
  }

  it("should refuse an image that is written out in its address", async () => {
    const refusedBy = await load(
      "img",
      "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    );

    expect(refusedBy).toBe("img-src");
  });

  it("should apply a style element that carries the page's nonce", async () => {
    expect(await applyStyle("with the nonce")).toBe(true);
  });

  it("should not apply a style element without the nonce", async () => {
    expect(await applyStyle("without the nonce")).toBe(false);
  });

  it("should not apply a style attribute written as text", async () => {
    expect(await applyStyle("as text")).toBe(false);
  });
});
