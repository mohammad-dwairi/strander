import { IconButton, MenuItem, MoreMenu } from "../../../components/controls";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import {
  useOpenOnGitHub,
  usePullRequests,
} from "../../../records/pull-request";

export function Tools({
  codebase,
  name,
  onCreate,
  onTurnOff,
}: {
  readonly codebase: CodebaseOfProject;
  readonly name: string;
  readonly onCreate: () => void;
  readonly onTurnOff: () => void;
}) {
  const { refetch, isFetching } = usePullRequests(codebase);
  const page = useOpenOnGitHub(codebase);
  return (
    <>
      <IconButton icon="plus" label="Create pull request…" onPress={onCreate} />
      <IconButton
        icon="fetch"
        label="Refresh"
        isDisabled={isFetching}
        onPress={() => void refetch()}
      />
      <MoreMenu>
        <MenuItem name="Open on GitHub" onAction={() => page.mutate(null)} />
        <MenuItem name={`Turn off for ${name}`} onAction={onTurnOff} />
      </MoreMenu>
    </>
  );
}
