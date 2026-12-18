import { describe, expect, it, vi } from 'vitest';
import { GanttFilter } from '../src/lib/helpers/ganttFilter';

type EventHandler = (id: string, task: any) => boolean;

function createMockGantt() {
  const handlers = new Map<string, EventHandler>();
  let seq = 0;

  const gantt = {
    attachEvent: vi.fn((eventName: string, handler: EventHandler) => {
      const id = `evt-${seq++}`;
      if (eventName === 'onBeforeTaskDisplay') {
        handlers.set(id, handler);
      }
      return id;
    }),
    detachEvent: vi.fn((id: string) => {
      handlers.delete(id);
    }),
    render: vi.fn(),
  } as any;

  return {
    gantt,
    runHandler(task: any): boolean {
      const firstHandler = [...handlers.values()][0];
      if (!firstHandler) return true;
      return firstHandler(task.id, task);
    },
    getHandlerCount(): number {
      return handlers.size;
    },
  };
}

describe('GanttFilter', () => {
  it('attaches onBeforeTaskDisplay event once', () => {
    const { gantt } = createMockGantt();
    const helper = new GanttFilter(gantt);
    const filter = vi.fn(() => true);

    helper.applyFilter(filter);
    helper.applyFilter(filter);

    expect(gantt.attachEvent).toHaveBeenCalledTimes(1);
    expect(gantt.attachEvent).toHaveBeenCalledWith('onBeforeTaskDisplay', expect.any(Function));
  });

  it('invokes the filter function for each task', () => {
    const { gantt, runHandler } = createMockGantt();
    const helper = new GanttFilter(gantt);

    helper.applyFilter((task) => task.text === 'visible');

    expect(runHandler({ id: '1', text: 'visible' })).toBe(true);
    expect(runHandler({ id: '2', text: 'hidden' })).toBe(false);
  });

  it('returns true when no filter is set', () => {
    const { gantt, runHandler } = createMockGantt();
    const helper = new GanttFilter(gantt);

    helper.applyFilter(null);

    expect(runHandler({ id: '1', text: 'any' })).toBe(true);
  });

  it('triggers render when filter reference changes', () => {
    const { gantt } = createMockGantt();
    const helper = new GanttFilter(gantt);
    const filterA = vi.fn(() => true);
    const filterB = vi.fn(() => true);

    helper.applyFilter(filterA);
    gantt.render.mockClear();

    helper.applyFilter(filterB);

    expect(gantt.render).toHaveBeenCalledTimes(1);
  });

  it('does not re-render when filter reference is the same', () => {
    const { gantt } = createMockGantt();
    const helper = new GanttFilter(gantt);
    const filter = vi.fn(() => true);

    helper.applyFilter(filter);
    gantt.render.mockClear();

    helper.applyFilter(filter);

    expect(gantt.render).not.toHaveBeenCalled();
  });

  it('triggers render when switching from a filter to null', () => {
    const { gantt } = createMockGantt();
    const helper = new GanttFilter(gantt);
    const filter = vi.fn(() => true);

    helper.applyFilter(filter);
    gantt.render.mockClear();

    helper.applyFilter(null);

    expect(gantt.render).toHaveBeenCalledTimes(1);
  });

  it('uses the latest filter after update', () => {
    const { gantt, runHandler } = createMockGantt();
    const helper = new GanttFilter(gantt);

    helper.applyFilter((task) => (task as any).priority === 'high');
    helper.applyFilter((task) => (task as any).priority === 'low');

    expect(runHandler({ id: '1', priority: 'high' })).toBe(false);
    expect(runHandler({ id: '2', priority: 'low' })).toBe(true);
  });

  it('detaches event on destroy', () => {
    const { gantt, getHandlerCount } = createMockGantt();
    const helper = new GanttFilter(gantt);

    helper.applyFilter(() => true);
    expect(getHandlerCount()).toBe(1);

    helper.destroy();

    expect(gantt.detachEvent).toHaveBeenCalledTimes(1);
    expect(getHandlerCount()).toBe(0);
  });

  it('does not throw on destroy when no event was attached', () => {
    const { gantt } = createMockGantt();
    const helper = new GanttFilter(gantt);

    expect(() => helper.destroy()).not.toThrow();
    expect(gantt.detachEvent).not.toHaveBeenCalled();
  });
});
