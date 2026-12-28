import { Icon } from "../../../components/controls";
import { PickDialog } from "../../../components/lists";
import { useBranches } from "../../../records/git";
import type { BranchesProps } from "./git-bar";
import { canCheckOut } from "./recent";

export function AllBranches({
  codebase,
  current,
  onPick,
  onClose,
}: BranchesProps & {
  readonly onPick: (name: string) => void;
  readonly onClose: () => void;
}) {
  const { data = [] } = useBranches(codebase);
  return (
    <PickDialog
      title="Checkout"
      find="Find a branch"
      rows={data.filter(canCheckOut).map(({ name }) => ({
        id: name,
        name,
        icon: <Icon name={name === current ? "check" : "branch"} />,
      }))}
      noMatch="No branch has these letters in its name."
      onPick={onPick}
      onClose={onClose}
    />
  );
}
