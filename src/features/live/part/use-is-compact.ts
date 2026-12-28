import { use } from "react";
import { formOf } from "../../../components/links";
import { Controls } from "./controls";

/** Whether nothing is shown but what it is, as the person chose. */
export const useIsCompact = () => formOf(use(Controls).href) === "card";
