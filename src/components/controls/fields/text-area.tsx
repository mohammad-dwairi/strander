import { TextField as AriaTextField } from "react-aria-components";
import { Parts } from "./field-parts";
import styles from "./fields.module.css";
import type { TextFieldProps } from "./text-field";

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
