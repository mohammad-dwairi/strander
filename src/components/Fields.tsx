import {
  FieldError,
  Input,
  Label,
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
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

export type NumberFieldProps = OwnProps &
  Omit<
    AriaNumberFieldProps,
    "children" | "className" | "style" | "formatOptions"
  >;

const formatOptions = { maximumFractionDigits: 6 };

/** A number. An empty field is `NaN`. */
export function NumberField({
  label,
  help,
  placeholder,
  ...props
}: NumberFieldProps) {
  return (
    <AriaNumberField
      {...props}
      formatOptions={formatOptions}
      className={styles.field}
    >
      <Parts label={label} help={help} placeholder={placeholder} />
    </AriaNumberField>
  );
}
