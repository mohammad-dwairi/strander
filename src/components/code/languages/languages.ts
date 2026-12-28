import {
  LanguageDescription,
  LanguageSupport,
  StreamLanguage,
  type StreamParser,
} from "@codemirror/language";
import { languages as known } from "@codemirror/language-data";
import {
  csharp,
  dart,
  kotlin,
  scala,
} from "@codemirror/legacy-modes/mode/clike";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { ownLanguages } from "./own-languages";

/**
 * Files whose names CodeMirror does not know, or takes for another language, with the language that they are in. The first
 * one that fits counts.
 */
const others: readonly (readonly [RegExp, string])[] = [
  [/^(Dockerfile|Containerfile)(\..+)?$|\.dockerfile$/i, "Dockerfile"],
  [/^\.(bash|zsh)(rc|env|_profile)$|^\.z?profile$|^gradlew$|\.zsh$/, "Shell"],
  [/\.(jsonc|json5|jsonl|ndjson|webmanifest|avsc|ipynb)$/, "JSON"],
  [/^\.(prettierrc|babelrc|swcrc|eslintrc)$/, "JSON"],
  [/^(composer|Pipfile|flake|deno)\.lock$/, "JSON"],
  [/^yarn\.lock$/, "YAML"],
  [/\.lock$/, "TOML"],
  [/^\.(clang-format|clangd|yamllint)$/, "YAML"],
  [/nginx.*\.conf$/i, "Nginx"],
  [
    /^\.env(\..+)?$|^\.(editorconfig|npmrc|gitconfig|gitmodules)$|\.(cfg|conf)$/,
    "Properties files",
  ],
  [
    /\.(plist|pom|fxml|xhtml|storyboard|xib|csproj|fsproj|props|targets|wsdl)$/,
    "XML",
  ],
  // What is written in the marks of HTML has its tags, scripts and styles in colour.
  [/\.(svelte|astro|jsp|ejs)$/, "HTML"],
  [/\.mdx$/, "Markdown"],
  [/\.(gemspec|podspec|rake)$|^(Podfile|Fastfile|Brewfile)$/, "Ruby"],
  [/\.(sbt|sc)$/, "Scala"],
  [/\.csx$/, "C#"],
  [/\.pyi$/, "Python"],
  [/\.(ddl|dml|psql)$/, "SQL"],
  // Mathematica and Octave have these files too, and are much rarer on a Mac.
  [/\.m$/, "Objective-C"],
];

type Style = string | null;

function withStyles(
  parser: StreamParser<unknown>,
  change: (
    style: Style,
    word: string,
    isNext: (sign: RegExp) => boolean,
  ) => Style,
): StreamParser<unknown> {
  return {
    ...parser,
    token(stream, state) {
      const style = parser.token(stream, state);
      return change(style, stream.current(), (sign) =>
        Boolean(stream.match(sign, false)),
      );
    },
  };
}

const PARENTHESIS = /^\(/;

/** In these languages a block can be all that a function is given: `plugins { }`. */
const PARENTHESIS_OR_BLOCK = /^(\(|\s*\{)/;

/** A name before what is given to it is that of a function. With a capital it is that of a class, but for some languages. */
function withFunctions(
  parser: StreamParser<unknown>,
  { given = PARENTHESIS, names = /^[\p{Ll}_$]/u } = {},
) {
  return withStyles(parser, (style, word, isNext) =>
    (style === "variable" || style === "def") &&
    names.test(word) &&
    isNext(given)
      ? "variableName.function"
      : style,
  );
}

/**
 * Some languages have no grammar in CodeMirror, but a simpler reader that goes from word to word. Here it tells more than it
 * does by itself, so that these look like the others.
 */
const readers: Readonly<Record<string, StreamParser<unknown>>> = {
  Kotlin: withFunctions(kotlin, { given: PARENTHESIS_OR_BLOCK }),
  Scala: withFunctions(scala),
  Dart: withFunctions(dart),
  Groovy: withFunctions(groovy, { given: PARENTHESIS_OR_BLOCK }),
  Swift: withFunctions(swift),
  "C#": withFunctions(csharp, { names: /^\w/ }),
  // It takes a word like `constructor` for a register, whose style is then none.
  Gas: withStyles(gas, (style) => (typeof style === "string" ? style : null)),
  "Properties files": withStyles(properties, (style) =>
    style === "def" ? "propertyName" : style === "quote" ? "string" : style,
  ),
};

/** Every language that code has colours for. */
export const languages = [
  ...ownLanguages,
  ...known.map((language) => {
    const reader = readers[language.name];
    if (!reader) return language;
    const { name, alias, extensions, filename } = language;
    const support = () => new LanguageSupport(StreamLanguage.define(reader));
    return LanguageDescription.of({
      name,
      alias,
      extensions,
      filename,
      load: () => Promise.resolve(support()),
    });
  }),
];

/** The language of a file, by its name, or nothing when there are no colours for it. */
export function languageOf(name: string): LanguageDescription | undefined {
  const other = others.find(([file]) => file.test(name))?.[1];
  return (
    languages.find((language) => language.name === other) ??
    LanguageDescription.matchFilename(languages, name) ??
    undefined
  );
}
