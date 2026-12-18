import type {
  AngularGanttDataConfig as ProDataConfig,
  DataCallbackChange as ProDataCallbackChange,
  GanttChange as ProGanttChange,
  GanttActionName,
} from './api';

export type { TaskId, GanttActionName, AngularGanttEvents, TaskFilter } from './api';

export type GanttEntityName = 'task' | 'link';

export interface GanttChange<T> extends Omit<ProGanttChange<T>, 'entity'> {
  entity: GanttEntityName;
}

export interface DataCallbackChange extends Omit<ProDataCallbackChange, 'entity'> {
  entity: GanttEntityName;
}

export interface BatchChanges {
  tasks?: DataCallbackChange[];
  links?: DataCallbackChange[];
}

export interface AngularGanttDataConfig extends Omit<ProDataConfig, 'save' | 'batchSave'> {
  save?: string | ((entity: GanttEntityName, action: GanttActionName, data: any, id: number | string) => any);
  batchSave?: (changes: BatchChanges) => void;
}

export const ENTITY_BUCKETS: Record<string, keyof BatchChanges> = {
  task: 'tasks',
  tasks: 'tasks',
  link: 'links',
  links: 'links',
};

export function getEntityBucket(entity: string): keyof BatchChanges | undefined {
  return ENTITY_BUCKETS[entity];
}
