import { keepOfWindow, readOfWindow } from "../../components/window-storage";

const KEY = "last-workspace";

/** The id of the workspace that was open last in this window, which the next launch opens again. */
export const lastWorkspace = () => readOfWindow(KEY);

/** Keeps the id for the next launch. Without it, Personal is opened. */
export const keepLastWorkspace = (id: string) => keepOfWindow(KEY, id);
