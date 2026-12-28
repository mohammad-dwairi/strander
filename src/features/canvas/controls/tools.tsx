import { Fragment } from "react";
import {
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuLine,
} from "../../../components/controls";
import { shapeItems } from "../menu";
import styles from "./controls.module.css";
import { type Tool, tools } from "./tool-list";

export interface ToolsProps {
  readonly tool: Tool;
  readonly onTool: (tool: Tool) => void;
  /** Asks which item a new card shows. */
  readonly onPick: () => void;
  /** Asks for a text that says what is in a diagram. */
  readonly onDescribe: () => void;
  readonly isShapesOpen: boolean;
  readonly onShapesOpen: (isOpen: boolean) => void;
}

/** What the pointer does on the board, and what can be put there. */
export function Tools({
  tool,
  onTool,
  onPick,
  onDescribe,
  isShapesOpen,
  onShapesOpen,
}: ToolsProps) {
  return (
    <div role="toolbar" aria-label="Tools" className={styles.tools}>
      {tools.map((part) => (
        <Fragment key={part[0].id}>
          {part.map(({ id, icon, label, action }) => (
            <IconButton
              key={id}
              icon={icon}
              label={label}
              keysOf={action}
              aria-pressed={tool === id}
              onPress={() => onTool(id)}
            />
          ))}
          <span className={styles.line} />
        </Fragment>
      ))}
      <Menu
        label="Add a shape"
        isOpen={isShapesOpen}
        onOpenChange={onShapesOpen}
        trigger={
          <IconButton icon="shape" label="Add a shape" keysOf="canvasShape" />
        }
      >
        {shapeItems((shape) => onTool(shape))}
        <MenuLine />
        <MenuItem
          icon={<Icon name="card" />}
          name="Diagram from text…"
          onAction={onDescribe}
        />
      </Menu>
      <IconButton
        icon="document"
        label="Add an item"
        keysOf="canvasItem"
        onPress={onPick}
      />
    </div>
  );
}
