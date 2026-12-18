export type TaskId = string | number;

export type GanttEntityName = 'task' | 'link' | 'resource' | 'resourceAssignment' | 'calendar' | 'marker';

export type GanttActionName = 'create' | 'update' | 'delete';

import type { GanttEventCallback, Task } from 'dhtmlx-gantt';

export interface GanttChange<T> {
  entity: GanttEntityName;
  action: GanttActionName;
  id: TaskId;
  data: T;
}

export interface DataCallbackChange {
  entity: string;
  action: string;
  data: any;
  id: number | string;
}

export interface BatchChanges {
  tasks?: DataCallbackChange[];
  links?: DataCallbackChange[];
  resources?: DataCallbackChange[];
  resourceAssignments?: DataCallbackChange[];
}

export interface AngularGanttDataConfig {
  load?: string | ((gantt: any) => any | Promise<any>);
  save?: string | ((entity: GanttEntityName, action: GanttActionName, data: any, id: number | string) => any);
  batchSave?: (changes: BatchChanges) => void;
}

type AngularEventHandler = (...args: any[]) => any;

export type AngularGanttEvents =
  Partial<GanttEventCallback> &
  Partial<Record<string, AngularEventHandler>>;

export type ResourceFilter = ((resource: any) => boolean) | null;

export type TaskFilter = ((task: Task) => boolean) | null;
