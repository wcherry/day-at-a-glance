import type { CalendarEvent, TimeFormat } from '../../client/src/types';
import { fmtHours as eventTime } from '../../client/src/utils';

export { eventTime };

export const eventSpan = (e: CalendarEvent, fmt: TimeFormat): string => (e.allDay ? 'All day' : `${eventTime(e.start, fmt)} – ${eventTime(e.end, fmt)}`);

/** Today's events that are over, by the clock on the wall. */
export const isOver = (e: CalendarEvent, now: Date): boolean => !e.allDay && e.end <= now.getHours() + now.getMinutes() / 60;
