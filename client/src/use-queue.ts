import { useCallback, useRef } from "react";

/**
 * Requests go one at a time, in the order of the clicks. That way an old
 * answer can never arrive after a newer one and undo it. Jobs never throw.
 */
export function useQueue() {
  const lastJob = useRef<Promise<unknown>>(Promise.resolve());
  return useCallback(<T>(job: () => Promise<T>): Promise<T> => {
    const result = lastJob.current.then(job);
    lastJob.current = result;
    return result;
  }, []);
}
