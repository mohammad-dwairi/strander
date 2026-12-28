import { useRef, useState } from "react";
import { Switch, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { Button } from "../../components/Button";
import { copyText } from "../../components/copyText";
import { Dialog } from "../../components/Dialog";
import type { Helper } from "../../ipc/types/Helper";
import { errorWords, sentenceMoment } from "../words";
import styles from "./Access.module.css";
import { type Client, clients, commandFor } from "./clients";
import { PersonalSwitch } from "./PersonalSwitch";
import {
  useAgents,
  useAllowPersonal,
  useForget,
  useTurnAccess,
} from "./queries";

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

function Connect({ helper }: { readonly helper: Helper }) {
  const [client, setClient] = useState<Client>("claude");
  const [copied, setCopied] = useState<Client>();
  const shown = useRef<HTMLElement>(null);
  const command = commandFor(client, helper);
  return (
    <section>
      <h3 className={styles.heading}>Connect an app</h3>
      <ToggleButtonGroup
        aria-label="App"
        className={styles.clients}
        disallowEmptySelection
        selectedKeys={[client]}
        onSelectionChange={(keys) =>
          setClient(clients.find(({ id }) => keys.has(id))!.id)
        }
      >
        {clients.map(({ id, name }) => (
          <ToggleButton key={id} id={id} className={styles.client}>
            {name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <p className={styles.how}>
        {client === "other"
          ? "Give the app this command as a local MCP server."
          : "Run this once in a terminal."}
      </p>
      <div className={styles.command}>
        <code ref={shown} className={`selectable ${styles.code}`}>
          {command}
        </code>
        <Button
          onPress={() => {
            if (copyText(command, shown.current!)) setCopied(client);
          }}
        >
          {copied === client ? "Copied" : "Copy"}
        </Button>
      </div>
    </section>
  );
}
