import { PageLink } from "@/features/navigation";

export function NotFound() {
  return (
    <>
      <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
        There's no page here
      </h1>
      <PageLink
        to="overview"
        className="inline-flex min-h-11 items-center underline decoration-input underline-offset-4"
      >
        Go to the Overview
      </PageLink>
    </>
  );
}
