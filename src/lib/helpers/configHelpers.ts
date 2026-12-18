import type { GanttConfigOptions, GanttStatic } from 'dhtmlx-gantt';
import { isEqual } from 'lodash-es';

type GanttConfig = Partial<GanttConfigOptions> | null | undefined;

export function handleZoomChange(gantt: GanttStatic, oldConfig: GanttConfig, newConfig: GanttConfig): void {
  const oldZoom = (oldConfig as any)?.zoom?.current;
  const newZoom = (newConfig as any)?.zoom?.current;
  const newLevels = (newConfig as any)?.zoom?.levels;
  const levelsChanged = !!newLevels && !isEqual((oldConfig as any)?.zoom?.levels, newLevels);

  // re-initializing the extension is the supported way of replacing its levels
  if ((gantt.config as any).zoom?.levels && (levelsChanged || !(gantt.ext.zoom as any)._initialized)) {
    gantt.ext.zoom.init((gantt.config as any).zoom);
  }
  // a re-init resets the active level, so `current` is re-applied together with new levels
  if (!newZoom || (newZoom === oldZoom && !levelsChanged)) return;

  gantt.ext.zoom.setLevel(newZoom);
}

export function applyConfigProperties(
  gantt: GanttStatic,
  newConfig: GanttConfig,
  oldConfig: GanttConfig,
  partial: boolean
): void {
  const nextConfig = (newConfig || {}) as Record<string, any>;
  const prevConfig = (oldConfig || {}) as Record<string, any>;

  for (const key in nextConfig) {
    if (partial && key === 'layout') continue;
    const oldVal = prevConfig[key];
    const newVal = nextConfig[key];
    if (partial && isEqual(newVal, oldVal)) {
      continue;
    }
    (gantt.config as any)[key] = newVal;
  }
}

export function syncLayoutProps(storedLayout: any, newLayout: any, oldLayout: any): void {
  if (!storedLayout || !newLayout || !oldLayout) return;

  if (Array.isArray(storedLayout) && Array.isArray(newLayout) && Array.isArray(oldLayout)) {
    for (let i = 0; i < storedLayout.length; i++) {
      syncLayoutProps(storedLayout[i], newLayout[i], oldLayout[i]);
    }
    return;
  }

  if (storedLayout.rows && newLayout.rows && oldLayout.rows) {
    syncLayoutProps(storedLayout.rows, newLayout.rows, oldLayout.rows);
  } else if (storedLayout.cols && newLayout.cols && oldLayout.cols) {
    syncLayoutProps(storedLayout.cols, newLayout.cols, oldLayout.cols);
  }

  for (const prop in newLayout) {
    if (prop === 'rows' || prop === 'cols') continue;
    const newVal = newLayout[prop];
    const oldVal = oldLayout[prop];
    if (!isEqual(newVal, oldVal)) {
      storedLayout[prop] = newVal;
    }
  }
}

export function applyFullConfig(gantt: GanttStatic, newConfig: GanttConfig, oldConfig: GanttConfig): void {
  const prevConfig = oldConfig || {};
  applyConfigProperties(gantt, newConfig, prevConfig, false);
  handleZoomChange(gantt, prevConfig, newConfig);
}

export function applyPartialConfig(gantt: GanttStatic, newConfig: GanttConfig, oldConfig: GanttConfig): void {
  applyConfigProperties(gantt, newConfig, oldConfig, true);
  handleZoomChange(gantt, oldConfig, newConfig);
}
