/**
 * The calendar day it is at a moment, in a time zone. The zone is always passed
 * in, so the server's own time zone never matters (AC2.8).
 */
export function dayAt(moment: Date, timeZone: string): string {
  return moment
    .toTemporalInstant()
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString();
}
