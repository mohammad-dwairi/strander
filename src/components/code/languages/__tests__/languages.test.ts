import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import {
  classHighlighter,
  highlightTree,
  tagHighlighter,
  tags,
} from "@lezer/highlight";
import { beforeAll, describe, expect, it } from "vitest";
import { languageOf, languages } from "../languages";

// As in the window of the app, where a language that assigns under a name like `constructor` would fail.
beforeAll(() => {
  Object.freeze(Object.prototype);
});

/** What the words of a text are, as the language of the file says it. */
async function wordsOf(
  file: string,
  text: string,
  highlighter = classHighlighter,
) {
  const language = await languageOf(file)!.load();
  const state = EditorState.create({ doc: text, extensions: language });
  const words = new Map<string, string>();
  highlightTree(
    ensureSyntaxTree(state, text.length, 5000)!,
    highlighter,
    (from, to, kinds) => words.set(text.slice(from, to), kinds),
  );
  return words;
}

describe("the languages of code", () => {
  it.each(languages.map(({ name }) => name))(
    "should have one that works in the locked page for %s",
    async (name) => {
      const file = languages.find((language) => language.name === name)!;
      const support = await file.load();
      const doc = 'a constructor toString "b" { 4 valueOf } // c\n';
      const state = EditorState.create({ doc, extensions: support });

      expect(ensureSyntaxTree(state, doc.length, 5000)?.length).toBe(
        doc.length,
      );
    },
  );

  it.each<[file: string, text: string, keyword?: string]>([
    ["A.kt", 'fun f() = g("a", 4) // c', "fun"],
    ["build.gradle.kts", 'val a = f("a", 4) // c', "val"],
    ["A.java", 'class A { String a = "a"; int b = 4; } // c', "class"],
    ["a.ts", 'const a: A = f("a", 4) // c', "const"],
    ["a.tsx", 'const a = <A b="a">{4}</A> // c', "const"],
    ["a.js", 'const a = f("a", 4) // c', "const"],
    ["a.py", 'def f(): g("a", 4) # c', "def"],
    ["a.go", 'func f() { g("a", 4) } // c', "func"],
    ["a.rs", 'fn f() { g("a", 4) } // c', "fn"],
    ["a.c", 'void f() { return g("a", 4); } // c', "return"],
    ["a.cpp", 'class A { int a = f("a", 4); }; // c', "class"],
    ["a.cs", 'class A { void F() { G("a", 4); } } // c', "class"],
    ["a.swift", 'func f() { g("a", 4) } // c', "func"],
    ["a.scala", 'def f = g("a", 4) // c', "def"],
    ["a.dart", 'class A { var a = f("a", 4); } // c', "class"],
    ["build.gradle", 'def a = f("a", 4) // c', "def"],
    ["a.rb", 'def f() g("a", 4) end # c', "def"],
    ["a.php", '<?php function f() { g("a", 4); } // c', "function"],
    ["a.sh", 'if [ "a" = 4 ]; then b; fi # c', "if"],
    [".zshrc", 'if [ "a" = 4 ]; then b; fi # c', "if"],
    ["a.sql", "SELECT 'a', 4 -- c", "SELECT"],
    ["Makefile", 'ifdef A\nB = "a"\n# c', "ifdef"],
    ["a.graphql", 'type A { b(c: C = "a", d: Int = 4): D } # c', "type"],
    ["main.tf", 'locals { a = ["a", 4] } # c', "locals"],
    ["a.lua", 'local a = f("a", 4) -- c', "local"],
    ["a.proto", 'message A { a = "a" 4 } // c', "message"],
    ["a.scss", '.a { b: "a" 4; } // c'],
    ["a.yaml", 'a: ["a", 4] # c'],
    ["a.toml", 'a = ["a", 4] # c'],
  ])("should tell the words of %s apart", async (file, text, keyword) => {
    const words = await wordsOf(file, text);

    const comment = /(\/\/|#|--) c/.exec(text)![0];
    expect(words.get(comment)).toContain("tok-comment");
    expect(words.get(/"a"|'a'/.exec(text)![0])).toContain("tok-string");
    if (text.includes("4") && file !== "a.scss")
      expect(words.get("4")).toBe("tok-number");
    if (keyword) expect(words.get(keyword)).toBe("tok-keyword");
  });

  it.each([
    ["A.kt", "fun price(a: Price) = a.map { it }", ["price", "map"]],
    ["build.gradle", "plugins { id('java') }", ["plugins", "id"]],
    ["A.cs", "class A { int Price() { } }", ["Price"]],
    ["a.scala", "def price(a: Int) = round(a)", ["price", "round"]],
    ["a.swift", "func price(a: Int) { round(a) }", ["price", "round"]],
  ])("should tell the functions in %s", async (file, text, functions) => {
    const ofFunctions = tagHighlighter([
      { tag: tags.function(tags.variableName), class: "function" },
    ]);
    const words = await wordsOf(file, text, ofFunctions);

    expect([...words.keys()]).toEqual(functions);
  });

  it("should tell the name of a setting from what it is", async () => {
    const words = await wordsOf("application.properties", "a.b=c\n");

    expect(words.get("a.b")).toBe("tok-propertyName");
    expect(words.get("c")).toBe("tok-string");
  });

  it("should tell what is in a Makefile", async () => {
    const words = await wordsOf(
      "Makefile",
      [
        "export CC := gcc",
        ".PHONY: all",
        "all clean: $(OBJ) main.o",
        "\t@if test -f $< ; then echo '#'; fi # c",
        "SRC = $(wildcard *.c)",
      ].join("\n"),
    );

    expect([...words]).toEqual([
      ["export", "tok-keyword"],
      ["CC", "tok-propertyName"],
      [".PHONY", "tok-keyword"],
      ["all clean", "tok-variableName"],
      ["$(OBJ)", "tok-propertyName"],
      ["\t@", "tok-meta"],
      ["if", "tok-keyword"],
      ["$<", "tok-propertyName"],
      ["then", "tok-keyword"],
      ["'#'", "tok-string"],
      ["fi", "tok-keyword"],
      ["# c", "tok-comment"],
      ["SRC", "tok-propertyName"],
      ["wildcard", "tok-keyword"],
    ]);
  });

  it("should tell what is in a file of Terraform, also in and after its texts", async () => {
    const words = await wordsOf(
      "main.tf",
      [
        'resource "aws_instance" "web" {',
        '  name = "a-${lower(var.env)}-b"',
        "  data = <<-EOT",
        "    if x = 1",
        "  EOT",
        "  tags = { on = true }",
        "  /* one",
        "  two */ count = 2",
        "}",
      ].join("\n"),
    );

    expect(words.get("resource")).toBe("tok-keyword");
    expect(words.get("lower")).toBe("tok-variableName");
    expect(words.get('-b"')).toBe("tok-string");
    expect(words.get("    if x = 1")).toBe("tok-string");
    expect(words.get("tags")).toBe("tok-propertyName");
    expect(words.get("true")).toBe("tok-atom");
    expect(words.get("  two */")).toBe("tok-comment");
    expect(words.get("count")).toBe("tok-propertyName");
  });

  it("should tell a word of GraphQL from a field of that name", async () => {
    const words = await wordsOf(
      "a.graphql",
      'query Q($id: ID!) { node(id: $id) @include(if: true) { ... on A { type } } }\n"""\nA "type"\n"""\ninput B { on: Int }',
    );

    expect(words.get("query")).toBe("tok-keyword");
    expect(words.get("$id")).toBe("tok-propertyName");
    expect(words.get("@include")).toBe("tok-meta");
    expect(words.has("type")).toBe(false);
    expect(words.get('A "type"')).toBe("tok-string");
    expect(words.get("input")).toBe("tok-keyword");
    expect(words.get("on")).toBe("tok-propertyName");
  });

  it("should tell what is in a list of ignored files", async () => {
    const words = await wordsOf(".gitignore", "# c\n*.log\n!keep#.log\n");

    expect([...words]).toEqual([
      ["# c", "tok-comment"],
      ["*", "tok-keyword"],
      ["!", "tok-keyword"],
    ]);
  });

  it.each([
    ["GNUmakefile", "Makefile"],
    ["rules.mk", "Makefile"],
    ["prod.tfvars", "Terraform"],
    [".terraform.lock.hcl", "Terraform"],
    ["schema.graphqls", "GraphQL"],
    [".dockerignore", "Git ignore"],
    ["Dockerfile.dev", "Dockerfile"],
    ["tsconfig.jsonc", "JSON"],
    [".env.local", "Properties files"],
    ["setup.cfg", "Properties files"],
    ["nginx.conf", "Nginx"],
    ["Cargo.lock", "TOML"],
    ["View.m", "Objective-C"],
    ["App.svelte", "HTML"],
    ["pom.xml", "XML"],
  ])("should take %s for %s", (file, name) => {
    expect(languageOf(file)?.name).toBe(name);
  });

  it("should have none for a file that it does not know", () => {
    expect(languageOf("LICENSE")).toBeUndefined();
    expect(languageOf("notes.unheard")).toBeUndefined();
  });
});
