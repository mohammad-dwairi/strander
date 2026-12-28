import {
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components";
import { type LineFieldProps, type OwnProps, Parts } from "./field-parts";
import styles from "./fields.module.css";

export type TextFieldProps = OwnProps &
  Omit<AriaTextFieldProps, "children" | "className" | "style">;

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
