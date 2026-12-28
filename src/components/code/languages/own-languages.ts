import {
  LanguageDescription,
  LanguageSupport,
  StreamLanguage,
} from "@codemirror/language";
import {
  type Rule,
  simpleMode,
} from "@codemirror/legacy-modes/mode/simple-mode";

/**
 * The languages that CodeMirror has not, each as rules that go from word to word. The first rule that fits counts. They tell
 * the words of a file apart and do not check them: a rule that is wrong about one gives it another colour, and no more.
 */

/** What a name before a parenthesis is. As text it would lose its dot. */
const ofFunction = () => "variableName.function";

const string: Rule = { regex: /"(?:[^"\\]|\\.)*"/, token: "string" };

const number: Rule = {
  regex: /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/,
  token: "number",
};

const comment: Rule = { regex: /#.*/, token: "comment" };

/** A word that no rule knows, as a whole, so that none begins in its middle. */
const word: Rule = { regex: /[\w-]+/, token: null };

const ofMake: Rule[] = [
  string,
  { regex: /'[^']*'/, token: "string" },
  // A call of one of its functions, and else a variable.
  { regex: /(\$[({])([a-z-]+)(?=\s)/, token: ["", "keyword"] },
  { regex: /\$(?:\([^()\s]*\)|\{[^{}\s]*\}|.)/, token: "property" },
];

const makefile = simpleMode({
  start: [
    comment,
    { sol: true, regex: /\t[@+-]*/, token: "meta", next: "recipe" },
    {
      sol: true,
      regex:
        / *(?:-?include|sinclude|ifn?eq|ifn?def|else|endif|define|endef|undefine|vpath)\b/,
      token: "keyword",
    },
    {
      sol: true,
      regex: / *(?:export|unexport|override|private)\b(?!\s*[:?+]?=)/,
      token: "keyword",
      next: "exported",
    },
    {
      sol: true,
      regex: / *[\w.-]+(?=\s*(?:[?+!]|:{1,3})?=)/,
      token: "property",
    },
    { sol: true, regex: /\.[A-Z_]+(?=\s*:)/, token: "keyword" },
    { sol: true, regex: /[^\s:#=][^:#=]*(?=:)/, token: ofFunction },
    ...ofMake,
    { regex: /[\w./-]+/, token: null },
  ],
  exported: [
    { regex: /\s+/, token: null },
    { regex: /[\w.-]+/, token: "property", next: "start" },
    { regex: /(?=.)/, token: null, next: "start" },
  ],
  // What the shell runs, in the lines that begin with a tab.
  recipe: [
    { sol: true, regex: /(?=[^\t])/, token: null, next: "start" },
    { sol: true, regex: /\t+[@+-]*/, token: "meta" },
    ...ofMake,
    comment,
    {
      regex:
        /(?:if|then|elif|else|fi|for|in|do|done|while|case|esac)(?![\w./-])/,
      token: "keyword",
    },
    { regex: /[\w./-]+/, token: null },
  ],
  languageData: { name: "makefile", commentTokens: { line: "#" } },
});

const ofTerraform: Rule[] = [
  comment,
  { regex: /\/\/.*/, token: "comment" },
  { regex: /\/\*/, token: "comment", push: "comment" },
  { regex: /<<-?[A-Z][A-Z_]*/, token: "string", push: "heredoc" },
  { regex: /"/, token: "string", push: "string" },
  // What a block is: `resource "aws_instance" "web" {`.
  {
    sol: true,
    regex: /\s*[a-z][\w-]*(?=(?:\s+"[^"]*")*\s*\{)/,
    token: "keyword",
  },
  { regex: /[A-Za-z_][\w-]*(?=\s*=(?![=>]))/, token: "property" },
  { regex: /(?:for|in|if)(?![\w-])/, token: "keyword" },
  { regex: /(?:true|false|null)(?![\w-])/, token: "atom" },
  { regex: /[a-z]\w*(?=\()/, token: ofFunction },
  number,
  { regex: /\{/, token: null, push: "braces" },
  word,
];

const ofTerraformText: Rule[] = [
  { regex: /\$\$\{|%%\{/, token: "string" },
  { regex: /[$%]\{~?/, token: "keyword", push: "template" },
];

const terraform = simpleMode({
  start: ofTerraform,
  braces: [{ regex: /\}/, token: null, pop: true }, ...ofTerraform],
  template: [{ regex: /~?\}/, token: "keyword", pop: true }, ...ofTerraform],
  comment: [
    { regex: /.*?\*\//, token: "comment", pop: true },
    { regex: /.+/, token: "comment" },
  ],
  string: [
    // One that nobody closed ends with its line.
    { sol: true, regex: /(?=.)/, token: null, pop: true },
    { regex: /"/, token: "string", pop: true },
    { regex: /\\./, token: "escape" },
    ...ofTerraformText,
    { regex: /[^"\\$%]+|./, token: "string" },
  ],
  heredoc: [
    { sol: true, regex: /\s*[A-Z][A-Z_]*\s*$/, token: "string", pop: true },
    ...ofTerraformText,
    { regex: /[^$%]+|./, token: "string" },
  ],
  languageData: {
    name: "terraform",
    commentTokens: { line: "#", block: { open: "/*", close: "*/" } },
  },
});

const graphql = simpleMode({
  start: [
    comment,
    { regex: /"""/, token: "string", next: "text" },
    string,
    // Each of these can be the name of a field too.
    {
      regex: /(?:query|mutation|subscription)(?=\s*[({]|\s+\w)/,
      token: "keyword",
    },
    {
      regex:
        /(?:type|input|enum|interface|union|scalar|schema|directive|extend|implements|fragment|on|repeatable)(?=\s*\{|\s+[\w@&])/,
      token: "keyword",
    },
    { regex: /(?:true|false|null)\b/, token: "atom" },
    { regex: /@\w+/, token: "meta" },
    { regex: /\$\w+/, token: "property" },
    { regex: /[A-Za-z_]\w*(?=\s*:)/, token: "property" },
    { regex: /[a-z_]\w*(?=\s*\()/, token: ofFunction },
    number,
    word,
  ],
  text: [
    { regex: /(?:[^"\\]|\\.|"(?!""))*"""/, token: "string", next: "start" },
    { regex: /.+/, token: "string" },
  ],
  languageData: { name: "graphql", commentTokens: { line: "#" } },
});

const gitignore = simpleMode({
  start: [
    { sol: true, regex: /#.*/, token: "comment" },
    { sol: true, regex: /!/, token: "keyword" },
    { regex: /\\./, token: "escape" },
    { regex: /\*+|\?|\[[^\]]*\]/, token: "keyword" },
    { regex: /[^*?[\\]+/, token: null },
  ],
  languageData: { name: "gitignore", commentTokens: { line: "#" } },
});

export const ownLanguages: readonly LanguageDescription[] = [
  {
    name: "Makefile",
    filename: /^(GNU)?makefile(\..+)?$/i,
    extensions: ["mk", "mak"],
    reader: makefile,
  },
  {
    name: "Terraform",
    extensions: ["tf", "tfvars", "tofu", "hcl"],
    reader: terraform,
  },
  {
    name: "GraphQL",
    extensions: ["graphql", "graphqls", "gql"],
    reader: graphql,
  },
  // Many other tools have a file of the same kind, such as `.dockerignore`.
  { name: "Git ignore", filename: /^\.\w+ignore$/, reader: gitignore },
].map(({ reader, ...language }) =>
  LanguageDescription.of({
    ...language,
    support: new LanguageSupport(StreamLanguage.define(reader)),
  }),
);
