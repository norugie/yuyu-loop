import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useQueue } from "@/use-queue";
import {
  largest,
  type Measure,
  type NumbersAnswer,
} from "../../../../shared/numbers";
import { fetchNumbers, putAmount, putTarget } from "./api";

/** An amount that isn't saved yet. It belongs to its day, whatever day is shown. */
export interface Unsaved {
  kind: Measure;
  date: string;
  to: number;
  state: "saving" | "failed";
}

interface State {
  /** The day these are for. Nothing while its first load is still going on. */
  shown?: {
    date: string;
    /** What the server has saved, never what we hope it will save */
    numbers: NumbersAnswer["numbers"] | undefined;
    failed: boolean;
  };
  unsaved: Unsaved[];
}

/** The day to show, and a number that goes up when it has to be loaded again */
interface Shown {
  date: string | undefined;
  loads: number;
}

/**
 * Water, steps and focused time of the day that is shown. This has its own
 * queue, so the habits never wait for it. `open` says whether the page with
 * the numbers is open.
 */
export function useNumbers({ date, loads }: Shown, open: boolean) {
  const inTurn = useQueue();
  const [state, setState] = useState<State>({ unsaved: [] });
  /** The same, for requests that start or end between two renders */
  const latest = useRef(state);
  const wantedDate = useRef(date);
  /** How often something was saved, for what is worked out from the numbers */
  const [saves, setSaves] = useState(0);
  const [failedUnseen, setFailedUnseen] = useState(false);
  const isOpen = useRef(open);

  const update = useCallback((change: (old: State) => State) => {
    latest.current = change(latest.current);
    setState(latest.current);
  }, []);
  const reportFailure = () => {
    if (!isOpen.current) setFailedUnseen(true);
  };

  const load = useCallback(
    async (day: string) => {
      const answer = await fetchNumbers(day).catch(() => undefined);
      if (day !== wantedDate.current) return answer;
      update(({ shown, unsaved }) => ({
        shown: {
          date: day,
          numbers:
            answer?.numbers ??
            (shown?.date === day ? shown.numbers : undefined),
          failed: !answer,
        },
        // A save that seemed to fail can have worked after all.
        unsaved: unsaved.filter(
          ({ kind, date, to, state }) =>
            state === "saving" ||
            date !== day ||
            answer?.numbers[kind].amount !== to,
        ),
      }));
      return answer;
    },
    [update],
  );

  useLayoutEffect(() => {
    wantedDate.current = date;
    isOpen.current = open;
    if (open) setFailedUnseen(false);
  }, [date, open]);

  const asked = useRef("");
  useEffect(() => {
    const request = `${date}, load ${loads}`;
    if (!date || asked.current === request) return;
    asked.current = request;
    void inTurn(() => load(date));
  }, [date, loads, inTurn, load]);

  const find = (kind: Measure, day: string) =>
    latest.current.unsaved.find((u) => u.kind === kind && u.date === day);
  const replace = (kind: Measure, day: string, by?: Unsaved) =>
    update((old) => ({
      ...old,
      unsaved: [
        ...old.unsaved.filter((u) => u.kind !== kind || u.date !== day),
        ...(by ? [by] : []),
      ],
    }));

  /** Sends the newest amount, so quick taps need only one or two requests. */
  const send = async (kind: Measure, day: string) => {
    const sending = find(kind, day);
    // The turn of an earlier tap has sent this one already.
    if (sending?.state !== "saving") return;
    const { to } = sending;
    const saved =
      (await putAmount(kind, day, to)) ||
      // Perhaps only the answer got lost.
      (await load(day))?.numbers[kind].amount === to;
    if (saved) {
      setSaves((count) => count + 1);
      update((old) => withAmount(old, kind, day, to));
    }
    // After a later tap, its own turn sends the rest.
    if (find(kind, day)?.to !== to) return;
    replace(kind, day, saved ? undefined : { ...sending, state: "failed" });
    if (!saved) reportFailure();
  };

  /** Saves a day's total. Shows it at once, as not saved yet. */
  const setAmount = (kind: Measure, day: string, to: number) => {
    replace(kind, day, { kind, date: day, to, state: "saving" });
    void inTurn(() => send(kind, day));
  };

  /** Counts from the newest amount, which can be newer than what is drawn. */
  const addGlasses = (day: string, by: number) => {
    const { shown } = latest.current;
    const saved = shown?.date === day ? shown.numbers?.water.amount : undefined;
    const amount = find("water", day)?.to ?? saved;
    if (amount === undefined) return;
    const to = amount + by;
    if (to >= 0 && to <= largest.water) setAmount("water", day, to);
  };

  /** Sets the target from today on. Says whether it was saved. */
  const setTarget = (kind: Measure, day: string, target: number | null) =>
    inTurn(async () => {
      const confirmed = await putTarget(kind, target);
      const answer = await load(day);
      const saved = confirmed || answer?.numbers[kind].target === target;
      if (saved) setSaves((count) => count + 1);
      else reportFailure();
      return saved;
    });

  const { shown, unsaved } = state;
  return {
    numbers: shown?.date === date ? shown?.numbers : undefined,
    /** They couldn't be loaded, or not again */
    failed: shown?.date === date && shown?.failed === true,
    unsaved,
    saves,
    failedUnseen,
    reload: async () => {
      if (date) await inTurn(() => load(date));
    },
    setAmount,
    addGlasses,
    setTarget,
  };
}

/** What the Overview gets to show the numbers */
export type NumbersView = Omit<ReturnType<typeof useNumbers>, "failedUnseen">;

function withAmount(
  old: State,
  kind: Measure,
  day: string,
  amount: number,
): State {
  const { shown } = old;
  if (shown?.date !== day || !shown.numbers) return old;
  const number = { ...shown.numbers[kind], amount };
  const numbers = { ...shown.numbers, [kind]: number };
  return { ...old, shown: { ...shown, numbers } };
}
