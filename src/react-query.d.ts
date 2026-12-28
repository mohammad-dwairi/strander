import type { CommandError } from "./ipc/types/command-error";

// Every read and every change goes through `call`, which rejects with this error alone.
declare module "@tanstack/react-query" {
  interface Register {
    defaultError: CommandError;
  }
}
