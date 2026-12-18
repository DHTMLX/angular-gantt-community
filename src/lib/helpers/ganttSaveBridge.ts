import type {
  TaskId,
  BatchChanges,
  DataCallbackChange,
} from '../../types/api';

export function createBatchQueueFlusher(
  callback: (changes: BatchChanges) => void,
  getEntityBucket: (entity: string) => keyof BatchChanges | undefined
): { enqueue: (entity: string, action: string, data: any, id: TaskId) => void; cancel: () => void } {
  let queue: Record<string, Record<string | number, DataCallbackChange>> = {};
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const flush = (): void => {
    const finalChanges: BatchChanges = {};
    for (const bucket of Object.keys(queue)) {
      (finalChanges as any)[bucket] = Object.values(queue[bucket]);
    }
    queue = {};
    timeoutId = null;
    callback(finalChanges);
  };

  const enqueue = (entity: string, action: string, data: any, id: TaskId): void => {
    const bucket = getEntityBucket(entity);
    if (!bucket) {
      return;
    }

    if (!queue[bucket]) {
      queue[bucket] = {};
    }

    const normalizedData = { ...data };
    if (normalizedData['!nativeeditor_status']) {
      delete normalizedData['!nativeeditor_status'];
    }

    const current = queue[bucket][id];
    if (current) {
      if (current.action === 'create') {
        if (action === 'update') {
          current.data = normalizedData;
        } else if (action === 'delete') {
          delete queue[bucket][id];
        }
      } else if (current.action === 'update') {
        current.data = normalizedData;
      } else {
        queue[bucket][id] = { entity, action, data: normalizedData, id };
      }
    } else {
      queue[bucket][id] = { entity, action, data: normalizedData, id };
    }

    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(flush, 20);
  };

  const cancel = (): void => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    queue = {};
  };

  return { enqueue, cancel };
}
