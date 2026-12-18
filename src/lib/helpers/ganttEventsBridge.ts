import type { GanttStatic } from 'dhtmlx-gantt';
import type { AngularGanttEvents } from '../../types/api';

type AngularEventHandler = (...args: any[]) => any;

interface AttachedEvent {
  eventId: string | number;
  handler: (...args: any[]) => any;
}

export class GanttEventsBridge {
  private readonly attachedEvents = new Map<string, AttachedEvent>();

  constructor(private readonly gantt: GanttStatic) {}

  applyEvents(nextEvents: AngularGanttEvents | null | undefined): void {
    const gantt = this.gantt as any;
    if (!gantt) return;

    const next = nextEvents || {};

    // Detach removed/changed handlers
    this.attachedEvents.forEach((attached, eventName) => {
      const nextHandler = next[eventName];
      if (typeof nextHandler !== 'function' || nextHandler !== attached.handler) {
        this.detachEvent(eventName);
      }
    });

    // Attach new/updated handlers
    for (const [eventName, handler] of Object.entries(next) as Array<[string, AngularEventHandler | undefined]>) {
      if (typeof handler !== 'function') {
        this.detachEvent(eventName);
        continue;
      }
      const existing = this.attachedEvents.get(eventName);
      if (existing && existing.handler === handler) continue; // same ref, skip
      if (existing) this.detachEvent(eventName);              // changed ref, detach old

      const eventId = gantt.attachEvent(eventName, handler);
      this.attachedEvents.set(eventName, { eventId, handler });
    }
  }

  destroy(): void {
    const gantt = this.gantt as any;
    this.attachedEvents.forEach((attached) => {
      try { gantt.detachEvent(attached.eventId); } catch { /* ignore */ }
    });
    this.attachedEvents.clear();
  }

  private detachEvent(eventName: string): void {
    const gantt = this.gantt as any;
    const attached = this.attachedEvents.get(eventName);
    if (!gantt || !attached) return;
    gantt.detachEvent(attached.eventId);
    this.attachedEvents.delete(eventName);
  }
}
