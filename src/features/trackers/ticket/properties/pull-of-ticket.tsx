import { Button } from "react-aria-components";
import { Icon } from "../../../../components/controls";
import type { LinkedPullRequest } from "../../../../ipc/types/linked-pull-request";
import { type LinkedPulls, SaidOf } from "../../../../records/pull-request";
import details from "../../../items/details/details.module.css";

export function PullOfTicket({
  link,
  pulls,
  onUnlink,
}: {
  readonly link: LinkedPullRequest;
  readonly pulls: LinkedPulls;
  readonly onUnlink: () => void;
}) {
  const said = pulls.said(link);
  const open = pulls.opens(link);
  const about = (
    <>
      <Icon name="pull-request" />
      <span className={details.name}>#{link.number}</span>
      {said && <SaidOf said={said} />}
    </>
  );
  return (
    <li className={details.link}>
      {open ? (
        <Button className={details.row} onPress={open}>
          {about}
        </Button>
      ) : (
        <span className={details.row}>{about}</span>
      )}
      <Button
        aria-label={`Remove the link to #${link.number}`}
        className={details.remove}
        onPress={onUnlink}
      >
        <Icon name="close" />
      </Button>
    </li>
  );
}
