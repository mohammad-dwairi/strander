import { typedTime, type TypedTime } from "../../time";
import { TextField } from "./text-field";

export interface TimeFieldProps {
  readonly typed: TypedTime;
  readonly onType: (typed: TypedTime) => void;
  readonly help?: string;
  /** Whether it cannot be left empty. */
  readonly isRequired?: boolean;
  readonly autoFocus?: boolean;
}

/** A time of a day, typed in any way that people write one. */
export function TimeField({
  typed,
  onType,
  help,
  isRequired = false,
  autoFocus,
}: TimeFieldProps) {
  return (
    <TextField
      label="Time"
      help={help}
      placeholder="14:30"
      value={typed.text}
      onChange={(text) => onType(typedTime(text))}
      validate={() =>
        typed.time === undefined || (isRequired && typed.time === null)
          ? "Write a time, such as 14:30."
          : null
      }
      maxLength={10}
      autoComplete="off"
      autoFocus={autoFocus}
    />
  );
}
