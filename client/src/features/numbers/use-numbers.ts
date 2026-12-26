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

/** An amount belongs to its day. A target counts from the day it is saved. */
export type Change = { kind: Measure } & (
  | { what: "amount"; date: string; to: number }
  | { what: "target"; to: number | null }
);

/** A change that isn't saved yet. It stays when another day is shown. */
export type Unsaved = Change & { state: "saving" | "failed" };

interface State {
  /** The day these are for. Nothing while its first load is still going on. */
  shown?: {
    date: string;
    /** What the server has saved, never what we hope it will save */
    numbers: NumbersAnswer["numbers"] | undefined;
    failed: boolean;
    /** The value of `loads` that this was loaded for */
    loads: number;
  };
  unsaved: Unsaved[];
}

interface Options {
  /** The day to show */
  date: string | undefined;
  /** The numbers are loaded again when this goes up. */
  loads: number;
  /** Whether the page with the numbers is open */
  open: boolean;
  /** Loads the day again, which can be a new one, and what follows from it. */
  onSaved: () => void;
}

const replaces = (a: Change, b: Change) =>
  a.kind === b.kind &&
  (a.what === "amount"
    ? b.what === "amount" && a.date === b.date
    : b.what === "target");

/**
 * Water, steps and focused time of the day that is shown. This has its own
 * queue, so the habits never wait for it.
 */
export function useNumbers({ date, loads, open, onSaved }: Options) {
  const inTurn = useQueue();
  const [state, setState] = useState<State>({ unsaved: [] });
  /** The same, for requests that start or end between two renders */
  const latest = useRef(state);
  const wantedDate = useRef(date);
  const wantedLoads = useRef(loads);
  const isOpen = useRef(open);
  /** Something couldn't be saved after the page was left. */
  const [failedUnseen, setFailedUnseen] = useState(false);

  const update = useCallback((change: (old: State) => State) => {
    latest.current = change(latest.current);
    setState(latest.current);
  }, []);

  const load = useCallback(
    async (day: string) => {
      const { current: loadsThen } = wantedLoads;
      const answer = await fetchNumbers(day).catch(() => undefined);
      if (day !== wantedDate.current) return answer;
      const { shown, unsaved } = latest.current;
      const old = shown?.date === day ? shown.numbers : undefined;
      // A save that seemed to fail can have worked after all.
      const left = unsaved.filter(
        (change) =>
          change.state === "saving" ||
          change.what === "target" ||
          change.date !== day ||
          answer?.numbers[change.kind].amount !== change.to,
      );
      update(() => ({
        shown: {
          date: day,
          numbers: answer?.numbers ?? old,
          failed: !answer,
          loads: loadsThen,
        },
        unsaved: left,
      }));
      if (left.length < unsaved.length) onSaved();
      return answer;
    },
    [update, onSaved],
  );

  useLayoutEffect(() => {
    wantedDate.current = date;
    wantedLoads.current = loads;
    isOpen.current = open;
    if (open) setFailedUnseen(false);
  }, [date, loads, open]);

  const asked = useRef("");
  useEffect(() => {
    const request = `${date}, load ${loads}`;
    if (!date || asked.current === request) return;
    asked.current = request;
    void inTurn(() => load(date));
  }, [date, loads, inTurn, load]);

  const reload = async () => {
    if (wantedDate.current) await load(wantedDate.current);
  };

  const find = (change: Change) =>
    latest.current.unsaved.find((other) => replaces(change, other));
  const put = (change: Change, by?: Unsaved) =>
    update(({ shown, unsaved }) => ({
      ...(shown && { shown }),
      unsaved: [
        ...unsaved.filter((other) => !replaces(change, other)),
        ...(by ? [by] : []),
      ],
    }));

  /** Sends the newest one, so quick taps need only one or two requests. */
  const send = async (change: Change) => {
    const sending = find(change);
    // The turn of an earlier tap has sent this one already.
    if (sending?.state !== "saving") return;
    const saved = (await sendOnce(sending)) || (await wasSaved(sending));
    // Only the server knows which day a new target counts from.
    if (saved && sending.what === "target") await reload();
    if (saved) update((old) => withAmount(old, sending));
    // After a later tap, its own turn sends the rest.
    if (find(change) === sending) settle(sending, saved);
    if (saved) onSaved();
  };

  const settle = (change: Change, saved: boolean) => {
    put(change, saved ? undefined : { ...change, state: "failed" });
    if (!saved && !isOpen.current) setFailedUnseen(true);
  };

  /** Perhaps only the answer got lost. */
  const wasSaved = async ({ kind, ...change }: Change) => {
    const day = change.what === "amount" ? change.date : wantedDate.current;
    const answer = day && (await load(day));
    if (!answer) return false;
    const { amount, target } = answer.numbers[kind];
    return change.to === (change.what === "amount" ? amount : target);
  };

  /** Shows it as not saved yet, and saves it. */
  const save = (change: Change) => {
    put(change, { ...change, state: "saving" });
    void inTurn(() => send(change));
  };

  /** Loads the numbers again, and then sends what couldn't be saved. */
  const retry = async () => {
    await inTurn(reload);
    if (latest.current.shown?.failed) return;
    for (const change of latest.current.unsaved) {
      if (change.state === "failed") save(change);
    }
  };

  /** Counts from the newest amount, which can be newer than what is drawn. */
  const addGlasses = (day: string, by: number) => {
    const { shown } = latest.current;
    const saved = shown?.date === day ? shown.numbers?.water.amount : undefined;
    if (saved === undefined) return;
    const change = { what: "amount", kind: "water", date: day } as const;
    const to = (find({ ...change, to: 0 })?.to ?? saved) + by;
    if (to >= 0 && to <= largest.water) save({ ...change, to });
  };

  const { shown, unsaved } = state;
  return {
    numbers: shown?.date === date ? shown?.numbers : undefined,
    /** They couldn't be loaded, or not again */
    failed: shown?.date === date && shown?.failed === true,
    /** Newer ones are on their way. */
    loading: shown?.date !== date || shown?.loads !== loads,
    unsaved,
    failedUnseen,
    retry,
    save,
    addGlasses,
  };
}

/** What the Overview gets to show the numbers */
export type NumbersView = Omit<ReturnType<typeof useNumbers>, "failedUnseen">;

const sendOnce = (change: Change) =>
  change.what === "amount"
    ? putAmount(change.kind, change.date, change.to)
    : putTarget(change.kind, change.to);

function withAmount(old: State, change: Change): State {
  const { shown } = old;
  if (change.what === "target" || !shown?.numbers) return old;
  if (shown.date !== change.date) return old;
  const { kind, to } = change;
  const number = { ...shown.numbers[kind], amount: to };
  const numbers = { ...shown.numbers, [kind]: number };
  return { ...old, shown: { ...shown, numbers } };
}
