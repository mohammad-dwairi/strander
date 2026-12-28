import { Icon, MenuItem, MenuLine } from "../../../components/controls";
import type { Branch } from "../../../ipc/types/branch";
import { useBranches } from "../../../records/git";
import type { BranchesProps } from "./git-bar";

/** How many branches the menu offers. All of them are found by typing. */
const RECENT = 6;

/** One of a remote that is here already is checked out as the one here. */
export const canCheckOut = ({ isRemote, isHere }: Branch) =>
  !isRemote || !isHere;

/** The branches that were worked on last, the one that is checked out first. */
export function Recent({
  codebase,
  current,
  isBusy,
  onSwitch,
  onAll,
}: BranchesProps & {
  readonly isBusy: boolean;
  readonly onSwitch: (name: string) => void;
  readonly onAll: () => void;
}) {
  const { data = [] } = useBranches(codebase);
  const others = data
    .filter(canCheckOut)
    .filter(({ name }) => name !== current);
  // One that is only at the remote is found among all of them.
  const recent = others.filter(({ isRemote }) => !isRemote).slice(0, RECENT);
  return (
    <>
      {current && (
        <MenuItem icon={<Icon name="branch" />} name={current} isCurrent />
      )}
      {recent.map(({ name }) => (
        <MenuItem
          key={name}
          icon={<Icon name="branch" />}
          name={name}
          isDisabled={isBusy}
          onAction={() => onSwitch(name)}
        />
      ))}
      {others.length > recent.length && (
        <MenuItem
          icon={<Icon name="more" />}
          name="All branches…"
          isDisabled={isBusy}
          onAction={onAll}
        />
      )}
      <MenuLine />
    </>
  );
}
