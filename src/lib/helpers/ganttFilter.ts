import type { GanttStatic, Task } from 'dhtmlx-gantt';
import type { TaskFilter } from '../../types/api';

export class GanttFilter {
  private currentFilter: TaskFilter = null;
  private eventId: string | null = null;

  constructor(private readonly gantt: GanttStatic) {}

  applyFilter(filter: TaskFilter): void {
    const changed = this.currentFilter !== filter;
    this.currentFilter = filter;

    if (!this.eventId) {
      this.eventId = this.gantt.attachEvent('onBeforeTaskDisplay', (id: string, task: Task) => {
        if (this.currentFilter) {
          return this.currentFilter(task);
        }
        return true;
      });
    }

    if (changed) {
      this.gantt.render();
    }
  }

  destroy(): void {
    if (this.eventId) {
      try {
        this.gantt.detachEvent(this.eventId);
      } catch { /* ignore */ }
      this.eventId = null;
    }
    this.currentFilter = null;
  }
}
