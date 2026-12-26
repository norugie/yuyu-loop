import {
  type Measure,
  measures,
  type NumbersAnswer,
} from "../../shared/numbers";

/** The part of the stand-in for the server that keeps the daily numbers */
export function fakeNumbers() {
  const state = {
    /** By day, then by kind */
    amounts: {} as Record<string, Partial<Record<Measure, number>>>,
    /** The same on every day from `targetsFrom` on. The history is the server's. */
    targets: {} as Partial<Record<Measure, number | null>>,
    targetsFrom: "",
    down: false,
    /** Saves, but the answer never arrives. */
    loseAnswers: false,
    requests: [] as string[],
    hold: false,
    waiting: [] as (() => void)[],
  };

  const showDay = (date: string): NumbersAnswer => {
    const number = (kind: Measure) => ({
      amount: state.amounts[date]?.[kind] ?? 0,
      target: date >= state.targetsFrom ? (state.targets[kind] ?? null) : null,
    });
    return {
      date,
      numbers: {
        water: number("water"),
        steps: number("steps"),
        focus: number("focus"),
      },
    };
  };

  async function answer(path: string, init: RequestInit): Promise<Response> {
    const [, , , what = "", detail, date = ""] = path.split("/");
    if (init.method !== "PUT") {
      if (state.down) return new Response("", { status: 500 });
      return new Response(JSON.stringify(showDay(what)));
    }
    const body = JSON.parse(String(init.body));
    state.requests.push([what, detail, date, Object.values(body)].join(" "));
    if (state.hold) {
      await new Promise<void>((resolve) => state.waiting.push(resolve));
    }
    if (state.down) return new Response("", { status: 500 });
    const kind = what as Measure;
    if (detail === "target") state.targets[kind] = body.target;
    else state.amounts[date] = { ...state.amounts[date], [kind]: body.amount };
    if (state.loseAnswers) throw new TypeError("connection lost");
    return new Response(null, { status: 204 });
  }

  /** How many targets were reached that day, and how many there are */
  function total(date: string) {
    const counted = measures.filter((kind) => state.targets[kind]);
    const { numbers } = showDay(date);
    const done = counted.filter(
      (kind) => numbers[kind].amount >= (numbers[kind].target ?? 0),
    );
    return { done: done.length, counted: counted.length };
  }

  return Object.assign(state, {
    answer,
    total,
    letGo() {
      state.hold = false;
      for (const resolve of state.waiting.splice(0)) resolve();
    },
  });
}
