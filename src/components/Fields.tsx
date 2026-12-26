import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components";
import styles from "./Fields.module.css";

interface OwnProps {
  readonly label: string;
  readonly help?: string;
  readonly placeholder?: string;
}

function Parts({ label, help, placeholder }: OwnProps) {
  return (
    <>
      <Label className={styles.label}>{label}</Label>
      <Input className={styles.input} placeholder={placeholder} />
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

/** One line of text. Its form shows a problem once the person submits. */
export function TextField({
  label,
  help,
  placeholder,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField {...props} className={styles.field}>
      <Parts label={label} help={help} placeholder={placeholder} />
    </AriaTextField>
  );
}
