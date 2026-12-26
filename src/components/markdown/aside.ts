/**
 * Work that is done beside the page, in a worker, one request after another. A text can be written so that it takes
 * minutes, and only a worker can be stopped: it is when a request takes longer than `longest` milliseconds, or as soon
 * as `wanted` says that nobody waits for it any more. Nothing is the answer to a request that was not done.
 */
export function createAside<Request, Reply>(
  start: () => Worker,
  longest: (request: Request) => number,
) {
  let worker: Worker | undefined;
  let last: Promise<unknown> = Promise.resolve();

  function ask(wanted: AbortSignal, request: Request) {
    const asked = (worker ??= start());
    return new Promise<Reply | undefined>((resolve) => {
      const end = (reply?: Reply) => {
        clearTimeout(timer);
        wanted.removeEventListener("abort", giveUp);
        resolve(reply);
      };
      const giveUp = () => {
        asked.terminate();
        worker = undefined;
        end();
      };
      // A busy page can come to the timer before a reply that is there already, so the reply gets one more turn.
      let timer = setTimeout(() => {
        timer = setTimeout(giveUp);
      }, longest(request));
      wanted.addEventListener("abort", giveUp);
      asked.onerror = giveUp;
      asked.onmessage = ({ data }: MessageEvent<Reply>) => end(data);
      asked.postMessage(request);
    });
  }

  return (wanted: AbortSignal, request: Request) => {
    const reply = last
      .then(() => (wanted.aborted ? undefined : ask(wanted, request)))
      // A worker that cannot start fails its own request and no later one.
      .catch(() => undefined);
    last = reply;
    return reply;
  };
}
