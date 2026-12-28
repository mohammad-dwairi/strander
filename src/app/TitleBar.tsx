import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../components/Button";
import {
  chooseArrows,
  chooseCable,
  chooseCodeTheme,
  chooseTexture,
  chooseTheme,
  chooseWidth,
  codeThemes,
  themes,
  useAppearance,
  widths,
} from "../components/appearance";
import { Icon } from "../components/Icon";
import {
  Menu,
  MenuItem,
  MenuLine,
  MenuSection,
  Submenu,
} from "../components/Menu";
import { Mark } from "../features/Mark";
import {
  useChooseNotifications,
  useNotifications,
} from "../features/notifications/queries";
import type { Project } from "../ipc/types/Project";
import styles from "./TitleBar.module.css";
import { WindowControls } from "./WindowControls";

export interface TitleBarProps {
  /** The colour of the project on screen, which the bar glows in. */
  readonly project?: Project;
  /** What the bar has in an open workspace. Before one is read it is empty. */
  readonly children?: ReactNode;
  /** The tabs of the open projects, in a row of their own under it. */
  readonly tabs?: ReactNode;
}

/**
 * The bar across the top, under the Mac's window controls. A press on what carries Tauri's drag-region attribute drags
 * the window, so no control carries it.
 */
export function TitleBar({ project, children, tabs }: TitleBarProps) {
  return (
    <header data-glow={project?.colour ?? "home"} className={styles.top}>
      <div data-tauri-drag-region className={styles.bar}>
        <WindowControls />
        {children}
      </div>
      {tabs}
    </header>
  );
}

export interface ToolbarProps {
  /** The project on screen, or nothing for Home. */
  readonly project?: Project;
  /** The projects that have a tab, in the order of the tabs. */
  readonly open: readonly Project[];
  /** The others that the person opened last. */
  readonly recent: readonly Project[];
  readonly onGoTo: (id: string) => void;
  /** Goes to where the person was before, or nothing when they were nowhere else. */
  readonly onBack?: () => void;
  /** Goes to where they came back from. */
  readonly onForward?: () => void;
  /** Goes to Home where the person left it, or from there to its page. */
  readonly onHome: () => void;
  /** Opens the search in everything. */
  readonly onSearch: () => void;
  /** Closes the project on screen. */
  readonly onCloseProject: () => void;
  /** Opens the project on screen in another window too. */
  readonly onOpenWindow: () => void;
  /** Goes to the page with all projects. */
  readonly onShowAll: () => void;
  /** Opens the settings of the project on screen. */
  readonly onProjectSettings: () => void;
  /** Opens what the person says about AI apps. */
  readonly onAccess: () => void;
  /** Opens the list of all keys. */
  readonly onKeymap: () => void;
  /** Whether the menu of the gear is open, which a key opens too. */
  readonly isSettingsOpen: boolean;
  readonly onSettingsOpen: (isOpen: boolean) => void;
  /** The app that is at work. */
  readonly agents: ReactNode;
}

/** What the person can be notified of. */
const noticeKinds = [
  { id: "reminders", name: "Reminders" },
  { id: "agents", name: "AI apps that wait for me" },
] as const;

/** The title bar's controls: where the window is, with the way to other projects, and the settings. */
export function Toolbar({
  project,
  open,
  recent,
  onGoTo,
  onBack,
  onForward,
  onHome,
  onSearch,
  onCloseProject,
  onOpenWindow,
  onShowAll,
  onProjectSettings,
  onAccess,
  onKeymap,
  isSettingsOpen,
  onSettingsOpen,
  agents,
}: ToolbarProps) {
  const appearance = useAppearance();
  const notifications = useNotifications();
  const choose = useChooseNotifications();
  const name = project?.details.name;
  const row = ({ id, colour, details }: Project) => (
    <MenuItem
      key={id}
      id={id}
      icon={<Mark name={details.name} colour={colour} size="small" />}
      name={details.name}
      isCurrent={id === project?.id}
      onAction={() => onGoTo(id)}
    />
  );
  return (
    <>
      {appearance.hasArrows && (
        <span className={styles.arrows}>
          <IconButton
            icon="left"
            isLarge
            label="Back"
            keysOf="back"
            isDisabled={!onBack}
            onPress={onBack}
          />
          <IconButton
            icon="right"
            isLarge
            label="Forward"
            keysOf="forward"
            isDisabled={!onForward}
            onPress={onForward}
          />
        </span>
      )}
      <IconButton
        icon="home"
        isLarge
        label="Home"
        keysOf="home"
        aria-current={project ? undefined : "page"}
        onPress={onHome}
      />
      <Menu
        label="Projects"
        trigger={
          <Button
            className={styles.switcher}
            aria-label={name && `${name}, go to another project`}
          >
            {project && (
              <Mark
                name={project.details.name}
                colour={project.colour}
                size="medium"
              />
            )}
            <span className={styles.name}>{name ?? "Choose a project"}</span>
            <Icon name="chevron-down" />
          </Button>
        }
      >
        {open.length > 0 && (
          <MenuSection title="Open projects">{open.map(row)}</MenuSection>
        )}
        {recent.length > 0 && (
          <MenuSection title="Recent projects">{recent.map(row)}</MenuSection>
        )}
        {open.length + recent.length > 0 && <MenuLine />}
        <MenuItem
          icon={<Icon name="folder" />}
          name="All projects"
          onAction={onShowAll}
        />
        {project && (
          <MenuItem
            icon={<Icon name="open" />}
            name="Open project in new window"
            onAction={onOpenWindow}
          />
        )}
        {project && (
          <MenuItem
            icon={<Icon name="close" />}
            name="Close project"
            keysOf="closeProject"
            onAction={onCloseProject}
          />
        )}
      </Menu>
      <span data-tauri-drag-region className={styles.space} />
      {agents}
      <IconButton
        icon="find"
        isLarge
        label="Search"
        keysOf="searchAll"
        onPress={onSearch}
      />
      <Menu
        label="Settings"
        isOpen={isSettingsOpen}
        onOpenChange={onSettingsOpen}
        trigger={
          <IconButton icon="gear" isLarge label="Settings" keysOf="settings" />
        }
      >
        {project && (
          <MenuSection title={`Project: ${project.details.name}`}>
            <MenuItem
              icon={<Icon name="gear" />}
              name="Project settings…"
              onAction={onProjectSettings}
            />
          </MenuSection>
        )}
        <MenuSection title="On this Mac">
          <MenuItem
            icon={<Icon name="agent" />}
            name="AI access…"
            onAction={onAccess}
          />
          <MenuItem
            icon={<Icon name="keyboard" />}
            name="Keyboard shortcuts…"
            keysOf="keymap"
            onAction={onKeymap}
          />
          <MenuItem
            icon={<Icon name="left" />}
            name="Back and forward arrows"
            isCurrent={appearance.hasArrows}
            onAction={() => chooseArrows(!appearance.hasArrows)}
          />
          {notifications && notifications.standing !== "unavailable" && (
            <Submenu icon={<Icon name="bell" />} name="Notifications">
              <MenuSection
                title={
                  notifications.standing === "refused"
                    ? "Not allowed in System Settings"
                    : "Notify me of"
                }
              >
                {noticeKinds.map(({ id, name }) => (
                  <MenuItem
                    key={id}
                    id={id}
                    name={name}
                    isCurrent={notifications.choices[id]}
                    onAction={() =>
                      choose.mutate({
                        ...notifications.choices,
                        [id]: !notifications.choices[id],
                      })
                    }
                  />
                ))}
              </MenuSection>
            </Submenu>
          )}
          <Submenu icon={<Icon name="palette" />} name="Appearance">
            {themes.map(({ id, name }) => (
              <MenuItem
                key={id}
                id={id}
                name={name}
                isCurrent={id === appearance.theme}
                onAction={() => chooseTheme(id)}
              />
            ))}
          </Submenu>
          <Submenu icon={<Icon name="code" />} name="Code theme">
            {codeThemes.map(({ id, name }) => (
              <MenuItem
                key={id}
                id={id}
                icon={<Swatch codeTheme={id} />}
                name={name}
                isCurrent={id === appearance.codeTheme}
                onAction={() => chooseCodeTheme(id)}
              />
            ))}
          </Submenu>
          <Submenu icon={<Icon name="document" />} name="Document defaults">
            <MenuItem
              id="texture"
              name="Paper texture"
              isCurrent={appearance.hasTexture}
              onAction={() => chooseTexture(!appearance.hasTexture)}
            />
            <MenuItem
              id="cable"
              name="Cable to what it shows"
              isCurrent={appearance.hasCable}
              onAction={() => chooseCable(!appearance.hasCable)}
            />
            <MenuSection title="Width">
              {widths.map(({ id, name }) => (
                <MenuItem
                  key={id}
                  id={id}
                  name={name}
                  isCurrent={id === appearance.width}
                  onAction={() => chooseWidth(id)}
                />
              ))}
            </MenuSection>
          </Submenu>
        </MenuSection>
      </Menu>
    </>
  );
}

/** The ground of a theme for code, with four of its colours. */
function Swatch({ codeTheme }: { readonly codeTheme: string }) {
  return (
    <span aria-hidden data-code={codeTheme} className={styles.swatch}>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
