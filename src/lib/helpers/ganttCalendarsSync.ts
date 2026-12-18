import { cloneDeep, isEqual } from 'lodash-es';
import type { CalendarConfig, GanttStatic, WorkDaysTuple } from 'dhtmlx-gantt';
import type { TaskId } from '../../types/api';

export interface Calendar {
  id: string | number;
  hours?: Array<string | number>;
  days?: CalendarDays;
  customWeeks?: Record<string, CalendarCustomWeek>;
  [key: string]: any;
}

type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;
type CalendarDayValue = Array<string | number> | string | boolean | number;

interface CalendarDays {
  weekdays?: Partial<Record<WeekDay, CalendarDayValue>> | WorkDaysTuple;
  dates?: Record<string, CalendarDayValue>;
}

interface CalendarCustomWeek {
  from: Date;
  to: Date;
  hours?: Array<string | number>;
  days?: CalendarDays;
}

function buildDaysConfig(days: CalendarDays | undefined) {
  const weekConfig: Record<string | number, CalendarDayValue | undefined> = {};
  for (let i = 0; i < 7; i += 1) {
    weekConfig[i] = days?.weekdays?.[i as WeekDay] as CalendarDayValue | undefined;
  }

  if (days?.dates) {
    Object.entries(days.dates).forEach(([date, setting]) => {
      weekConfig[new Date(date).valueOf()] = setting;
    });
  }

  return weekConfig;
}

function buildCustomWeeksConfig(
  customWeeks: Record<string, CalendarCustomWeek> | undefined,
  globalHours: Array<string | number>
) {
  if (!customWeeks) {
    return undefined;
  }

  const customWeeksConfig: Record<string, any> = {};
  Object.entries(customWeeks).forEach(([name, week]) => {
    customWeeksConfig[name] = {
      from: week.from,
      to: week.to,
      hours: week.hours || globalHours,
      dates: buildDaysConfig(week.days),
    };
  });

  return customWeeksConfig;
}

function transformToGanttConfig(calendar: Calendar | CalendarConfig): CalendarConfig {
  if ('worktime' in calendar) {
    return cloneDeep(calendar as CalendarConfig);
  }

  const wrapperCalendar = calendar as Calendar;
  const defaultHours: Array<string | number> = wrapperCalendar.hours || ['00:00-24:00'];
  const config: any = {
    id: wrapperCalendar.id,
    worktime: {
      hours: defaultHours,
      dates: buildDaysConfig(wrapperCalendar.days),
    },
  };

  const customWeeks = buildCustomWeeksConfig(wrapperCalendar.customWeeks, defaultHours);
  if (customWeeks) {
    config.worktime.customWeeks = customWeeks;
  }

  return config;
}

export class GanttCalendarsSync {
  private prevCalendarsById = new Map<TaskId, Calendar>();

  constructor(private readonly gantt: GanttStatic) {}

  parseInitial(calendars: Calendar[] | null): void {
    this.prevCalendarsById = this.indexById(calendars ?? []);
    this.patchCalendars(new Map(), this.prevCalendarsById);
  }

  applyUpdates(changes: Record<string, any>, calendars: Calendar[] | null): void {
    if (changes['calendars']) {
      const next = this.indexById(calendars ?? []);
      this.patchCalendars(this.prevCalendarsById, next);
      this.prevCalendarsById = next;
    }
  }

  destroy(): void {
    this.prevCalendarsById.clear();
  }

  private patchCalendars(_prev: Map<TaskId, Calendar>, next: Map<TaskId, Calendar>): void {
    const gantt = this.gantt as any;
    const runtimeCalendars = typeof gantt.getCalendars === 'function' ? gantt.getCalendars() : [];
    const existingCalendarIds = new Set<TaskId>(
      (runtimeCalendars ?? []).map((calendar: any) => calendar.id as TaskId)
    );
    const nextCalendarIds = new Set<TaskId>(next.keys());

    for (const [id, calendar] of next) {
      if (
        typeof gantt.getCalendar !== 'function' ||
        typeof gantt.createCalendar !== 'function' ||
        typeof gantt.addCalendar !== 'function'
      ) {
        continue;
      }

      try {
        const existingCalendar = gantt.getCalendar(id);
        const nextConfig = transformToGanttConfig(calendar as Calendar | CalendarConfig);
        const nextCalendar = gantt.createCalendar(nextConfig as any);

        if (!existingCalendar || !isEqual(existingCalendar._worktime, nextCalendar?._worktime)) {
          if (existingCalendar) {
            this.deleteCalendarCompat(id);
          }

          if (nextCalendar) {
            nextCalendar.id = id;
            gantt.addCalendar(nextCalendar);
          }
        }
      } catch {
        // ignore calendar sync errors to preserve wrapper resilience
      }
    }

    for (const id of existingCalendarIds) {
      if (!nextCalendarIds.has(id)) {
        this.deleteCalendarCompat(id);
      }
    }

    this.gantt.render();
  }

  private indexById<T extends { id: TaskId }>(items: T[]): Map<TaskId, T> {
    const map = new Map<TaskId, T>();
    for (const item of items) {
      if (!item || item.id === undefined || item.id === null) continue;
      map.set(item.id, item);
    }
    return map;
  }

  private deleteCalendarCompat(id: TaskId): void {
    const gantt = this.gantt as any;

    if (typeof gantt.deleteCalendar === 'function') {
      try {
        gantt.deleteCalendar(id);
        return;
      } catch {
        // fall through to legacy removeCalendar
      }
    }

    if (typeof gantt.removeCalendar === 'function') {
      try {
        gantt.removeCalendar(id);
      } catch {
        // ignore
      }
    }
  }
}
