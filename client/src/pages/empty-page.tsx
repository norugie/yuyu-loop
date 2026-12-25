import { YuyuPanel } from "@/features/yuyu";

/** For the pages that aren't planned yet */
export function EmptyPage(props: { name: string; about: "goals" | "journal" }) {
  return (
    <>
      <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
        {props.name}
      </h1>
      <div className="max-w-xl">
        <YuyuPanel about={props.about} />
      </div>
    </>
  );
}
