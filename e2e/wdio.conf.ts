import { clearOwnFolder, PROFILE } from "./own-folder";

export const config: WebdriverIO.Config = {
  runner: "local",
  specs: ["./*.e2e.ts"],
  maxInstances: 1,
  capabilities: [
    {
      browserName: "tauri",
      "wdio:tauriServiceOptions": {
        // The app that `pnpm check:app` builds with the `e2e` feature, relative to the repository's root.
        appBinaryPath: "target/debug/strander",
        windowLabel: "main",
        // Files and a log of the tests' own, apart from those of a person.
        env: { STRANDER_PROFILE: PROFILE },
      },
    },
  ],
  onPrepare: clearOwnFolder,
  services: ["@wdio/tauri-service"],
  framework: "mocha",
  reporters: ["spec"],
  logLevel: "warn",
};
