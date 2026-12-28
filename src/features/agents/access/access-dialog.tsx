import { Switch } from "react-aria-components";
import { Button, Dialog } from "../../../components/controls";
import {
  useAgents,
  useAllowPersonal,
  useForget,
  useTurnAccess,
} from "../../../records/agent";
import { errorWords, sentenceMoment } from "../../../records/words";
import styles from "./access.module.css";
import { Connect } from "./connect";
import { PersonalSwitch } from "./personal-switch";

export interface AccessDialogProps {
  readonly now: Date;
  readonly onClose: () => void;
}

/** Whether apps on this Mac can use Strander, how to connect one, and which ones the person allowed. */
export function AccessDialog({ now, onClose }: AccessDialogProps) {
  const state = useAgents();
  const turn = useTurnAccess();
  const forget = useForget();
  const allow = useAllowPersonal();
  const problem = turn.error ?? forget.error ?? allow.error;
  return (
    <Dialog
      title="AI access"
      leave="Done"
      problem={problem ? errorWords(problem) : undefined}
      onClose={onClose}
    >
      <Switch
        className={styles.switch}
        isSelected={state?.isOn ?? false}
        isDisabled={!state || turn.isPending}
        onChange={(isOn) => turn.mutate(isOn)}
      >
        <span className={styles.about}>
          <span className={styles.strong}>Let AI apps on this Mac connect</span>
          <span className={styles.muted}>
            Each new app asks you once. They can connect only while Strander is
            open.
          </span>
        </span>
        <span className={styles.track}>
          <span className={styles.knob} />
        </span>
      </Switch>
      {state?.isOn && (
        <>
          <Connect helper={state.helper} />
          <section>
            <h3 className={styles.heading}>Allowed apps</h3>
            <p className={styles.muted}>
              {state.allowed.length === 0
                ? "No app is allowed yet."
                : "They can use all workspaces, but Personal only if you turn it on."}
            </p>
            {state.allowed.length > 0 && (
              <ul aria-label="Allowed apps" className={styles.apps}>
                {state.allowed.map(({ name, allowedAt, usesPersonal }) => (
                  <li key={name} className={styles.app}>
                    <span className={styles.about}>
                      <span className={styles.strong}>{name}</span>
                      <span className={styles.muted}>
                        Allowed {sentenceMoment(allowedAt, now)}
                      </span>
                    </span>
                    <PersonalSwitch
                      label={`${name} can use Personal`}
                      isOn={usesPersonal}
                      isDisabled={allow.isPending}
                      onChange={(usesPersonal) =>
                        allow.mutate({ app: name, usesPersonal })
                      }
                    >
                      Personal
                    </PersonalSwitch>
                    <Button
                      aria-label={`Remove ${name}`}
                      isDisabled={forget.isPending}
                      onPress={() => forget.mutate(name)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Dialog>
  );
}
