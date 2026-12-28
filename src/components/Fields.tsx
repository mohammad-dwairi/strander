import {
  FieldError,
  Input,
  Label,
  Text,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components";
import styles from "./Fields.module.css";
import { type TypedTime, typedTime } from "./time";

interface OwnProps {
  readonly label: string;
  readonly help?: string;
  readonly placeholder?: string;
}

function Parts({
  label,
  help,
  placeholder,
  rows,
}: OwnProps & { readonly rows?: number }) {
  return (
    <>
      <Label className={styles.label}>{label}</Label>
      {rows ? (
        <AriaTextArea
          className={`${styles.input} ${styles.area}`}
          placeholder={placeholder}
          rows={rows}
        />
      ) : (
        <Input className={styles.input} placeholder={placeholder} />
      )}
      {help && (
        <Text slot="description" className={styles.help}>
          {help}
        </Text>
      )}
      <FieldError className={styles.problem} />
    </>
  );
}

export type TextFieldProps = OwnProps &
  Omit<AriaTextFieldProps, "children" | "className" | "style">;

export interface LineFieldProps extends TextFieldProps {
  /** Whether typing replaces what is there, as for another name. */
  readonly isSelectedOnFocus?: boolean;
}

/** One line of text. Its form shows a problem once the person submits. */
export function TextField({
  label,
  help,
  placeholder,
  isSelectedOnFocus,
  ...props
}: LineFieldProps) {
  return (
    <AriaTextField
      {...props}
      className={styles.field}
      onFocus={({ target }) => {
        if (isSelectedOnFocus) (target as HTMLInputElement).select();
      }}
    >
      <Parts label={label} help={help} placeholder={placeholder} />
    </AriaTextField>
  );
}

/** Text of as many lines as the person likes. Return starts a line, so it does not submit the form. */
export function TextArea({
  label,
  help,
  placeholder,
  rows = 5,
  ...props
}: TextFieldProps & { readonly rows?: number }) {
  return (
    <AriaTextField {...props} className={styles.field}>
      <Parts label={label} help={help} placeholder={placeholder} rows={rows} />
    </AriaTextField>
  );
}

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
