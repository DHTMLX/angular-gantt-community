import { describe, expect, it, vi } from 'vitest';
import { GanttOptionsSync } from '../src/lib/helpers/ganttOptionsSync';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function createColsLayout(gridWidth = 300, timelineRowHeight = 32): any {
  return {
    cols: [
      { view: 'grid', id: 'grid', width: gridWidth },
      { resizer: true, width: 1 },
      { view: 'timeline', id: 'timeline', row_height: timelineRowHeight },
    ],
  };
}

function createRowsLayout(): any {
  return {
    rows: [
      { view: 'grid', id: 'grid' },
      { resizer: true },
      { view: 'timeline', id: 'timeline' },
    ],
  };
}

function createMockGantt() {
  const zoomExtension = {
    _initialized: false,
    init: vi.fn((config: any) => {
      zoomExtension._initialized = true;
      return config;
    }),
    setLevel: vi.fn(),
  };

  const gantt = {
    $destroyed: false,
    config: {} as Record<string, any>,
    $layout: null as any,
    templates: {},
    i18n: { setLocale: vi.fn() },
    ext: { zoom: zoomExtension },
    render: vi.fn(),
    plugins: vi.fn(),
    setSkin: vi.fn(),
  } as any;

  return { gantt, zoomExtension };
}

describe('GanttOptionsSync', () => {
  it('initializes zoom extension and sets zoom level on config apply', () => {
    const { gantt, zoomExtension } = createMockGantt();
    const sync = new GanttOptionsSync(gantt);

    const config = {
      zoom: {
        current: 'year',
        levels: [{ name: 'day' }, { name: 'year' }],
      },
    } as any;

    sync.applyInitial({
      config,
      templates: null,
      plugins: null,
      locale: null,
      theme: null,
    });

    expect(zoomExtension.init).toHaveBeenCalledTimes(1);
    expect(zoomExtension.init).toHaveBeenCalledWith(gantt.config.zoom);
    expect(zoomExtension.setLevel).toHaveBeenCalledTimes(1);
    expect(zoomExtension.setLevel).toHaveBeenCalledWith('year');
  });

  it('re-initializes the zoom extension when the levels change', () => {
    const { gantt, zoomExtension } = createMockGantt();
    const sync = new GanttOptionsSync(gantt);

    const config = {
      zoom: {
        current: 'day',
        levels: [{ name: 'day' }, { name: 'year' }],
      },
    } as any;
    sync.applyInitial({
      config,
      templates: null,
      plugins: null,
      locale: null,
      theme: null,
    });
    zoomExtension.init.mockClear();
    zoomExtension.setLevel.mockClear();

    const nextConfig = {
      zoom: {
        current: 'day',
        levels: [{ name: 'day' }, { name: 'month' }, { name: 'year' }],
      },
    } as any;

    sync.applyUpdates(
      { config: true },
      {
        config: nextConfig,
        templates: null,
        plugins: null,
        locale: null,
        theme: null,
      }
    );

    expect(zoomExtension.init).toHaveBeenCalledTimes(1);
    expect(zoomExtension.init).toHaveBeenCalledWith(gantt.config.zoom);
    expect((gantt.config as any).zoom.levels).toHaveLength(3);
    // the re-init resets the active level, so `current` has to be re-applied
    expect(zoomExtension.setLevel).toHaveBeenCalledTimes(1);
    expect(zoomExtension.setLevel).toHaveBeenCalledWith('day');
  });

  it('does not touch the zoom extension when the levels stay the same', () => {
    const { gantt, zoomExtension } = createMockGantt();
    const sync = new GanttOptionsSync(gantt);

    const config = {
      zoom: {
        current: 'day',
        levels: [{ name: 'day' }, { name: 'year' }],
      },
    } as any;
    sync.applyInitial({
      config,
      templates: null,
      plugins: null,
      locale: null,
      theme: null,
    });
    zoomExtension.init.mockClear();
    zoomExtension.setLevel.mockClear();

    // a fresh but deep-equal levels array must not reset the extension
    const nextConfig = {
      zoom: {
        current: 'day',
        levels: [{ name: 'day' }, { name: 'year' }],
      },
    } as any;

    sync.applyUpdates(
      { config: true },
      {
        config: nextConfig,
        templates: null,
        plugins: null,
        locale: null,
        theme: null,
      }
    );

    expect(zoomExtension.init).not.toHaveBeenCalled();
    expect(zoomExtension.setLevel).not.toHaveBeenCalled();
  });

  it('triggers reinit and skips render when layout shape changes', () => {
    const { gantt } = createMockGantt();
    const reinit = vi.fn();
    const sync = new GanttOptionsSync(gantt, { reinit });

    const initialConfig = { layout: createColsLayout() } as any;
    sync.applyInitial({
      config: initialConfig,
      templates: null,
      plugins: null,
      locale: null,
      theme: null,
    });

    const nextConfig = { layout: createRowsLayout() } as any;
    gantt.render.mockClear();

    sync.applyUpdates(
      { config: true },
      {
        config: nextConfig,
        templates: null,
        plugins: null,
        locale: null,
        theme: null,
      }
    );

    expect(reinit).toHaveBeenCalledTimes(1);
    expect(gantt.render).not.toHaveBeenCalled();
    expect(gantt.config.layout).toEqual(nextConfig.layout);
  });

  it('uses in-place layout sync and render when layout shape is preserved', () => {
    const { gantt } = createMockGantt();
    const reinit = vi.fn();
    const sync = new GanttOptionsSync(gantt, { reinit });

    const oldLayout = createColsLayout(300, 32);
    sync.applyInitial({
      config: { layout: oldLayout } as any,
      templates: null,
      plugins: null,
      locale: null,
      theme: null,
    });

    gantt.config.layout = clone(oldLayout);
    gantt.$layout = {
      $cells: [
        { $config: { view: 'grid', id: 'grid', width: 300 } },
        { $config: { resizer: true, width: 1 } },
        { $config: { view: 'timeline', id: 'timeline', row_height: 32 } },
      ],
    };

    const newLayout = createColsLayout(340, 40);
    gantt.render.mockClear();
    reinit.mockClear();

    sync.applyUpdates(
      { config: true },
      {
        config: { layout: newLayout } as any,
        templates: null,
        plugins: null,
        locale: null,
        theme: null,
      }
    );

    expect(reinit).not.toHaveBeenCalled();
    expect(gantt.render).toHaveBeenCalledTimes(1);
    expect(gantt.config.layout.cols[0].width).toBe(340);
    expect(gantt.config.layout.cols[2].row_height).toBe(40);
    expect(gantt.$layout.$cells[0].$config.width).toBe(340);
    expect(gantt.$layout.$cells[2].$config.row_height).toBe(40);
  });
});
