import { useState } from "react";
import { DiagramError } from "../../components/diagram/source";
import { Dialog } from "../../components/Dialog";
import { TextArea } from "../../components/Fields";
import { MOST_SOURCE } from "./mermaid/read";

export interface DiagramDialogProps {
  /** Puts the diagram on the board, or throws a `DiagramError` that says why the text is none. */
  readonly onRead: (text: string) => void;
  readonly onClose: () => void;
}

const example = `flowchart TD
  A[Basket] --> B{Paid?}
  B -->|Yes| C[Send it]
  B -->|No| D[Ask again]`;

/** Makes a diagram of a text that says what is in it, such as one that an AI wrote. */
export function DiagramDialog({ onRead, onClose }: DiagramDialogProps) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  return (
    <Dialog
      title="Diagram from text"
      action="Add diagram"
      isPending={false}
      problem={problem}
      onSubmit={() => {
        try {
          onRead(text);
          onClose();
        } catch (error) {
          if (!(error instanceof DiagramError)) throw error;
          setProblem(error.message);
        }
      }}
      onClose={onClose}
    >
      <TextArea
        label="Mermaid"
        help="Flowcharts, class, state and sequence diagrams, and tables. You can ask any AI to write one."
        value={text}
        onChange={(text) => {
          setText(text);
          setProblem(undefined);
        }}
        placeholder={example}
        maxLength={MOST_SOURCE}
        rows={12}
        isRequired
        autoFocus
      />
    </Dialog>
  );
}
