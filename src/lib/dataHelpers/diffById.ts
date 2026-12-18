import { isEqual } from "lodash-es";

export interface DiffByIdResult<T> {
  added: T[];
  removed: T[];
  updated: T[];
}

export function diffById<T extends { id: string | number }>(
  prev: T[] | null | undefined,
  next: T[] | null | undefined
): DiffByIdResult<T> {
  const prevItems = prev || [];
  const nextItems = next || [];

  const added: T[] = [];
  const removed: T[] = [];
  const updated: T[] = [];

  if (!prevItems.length) {
    return {
      added: nextItems,
      removed,
      updated
    };
  }

  if (!nextItems.length) {
    return {
      added,
      removed: prevItems,
      updated
    };
  }

  const prevMap = new Map(prevItems.map(item => [item.id, item]));
  const nextMap = new Map(nextItems.map(item => [item.id, item]));

  nextItems.forEach(item => {
    const oldItem = prevMap.get(item.id);
    if (!oldItem) {
      added.push(item);
      return;
    }

    if (!isEqual(oldItem, item)) {
      updated.push(item);
    }
  });

  prevItems.forEach(item => {
    if (!nextMap.has(item.id)) {
      removed.push(item);
    }
  });

  return {
    added,
    removed,
    updated
  };
}

export function findRemovedItems<T extends { id: string | number }>(
  prev: T[] | null | undefined,
  next: T[] | null | undefined
): T[] {
  const prevItems = prev || [];
  const nextItems = next || [];

  if (!nextItems.length) {
    return prevItems;
  }

  const removed: T[] = [];
  const nextMap = new Map(nextItems.map(item => [item.id, item]));

  prevItems.forEach(item => {
    if (!nextMap.has(item.id) && !(item as any).$virtual) {
      removed.push(item);
    }
  });

  return removed;
}

export function mergeArrays<T extends { id: string | number }>(arr1: T[], arr2: T[]): T[] {
  const merged = new Map<string | number, T>();

  arr1.forEach(item => merged.set(item.id, item));
  arr2.forEach(item => merged.set(item.id, item));

  return Array.from(merged.values());
}

export function shouldReset<T extends { id: string | number }>(
  prev: T[] | null | undefined,
  next: T[] | null | undefined,
  diff: DiffByIdResult<T>
): boolean {
  const prevItems = prev || [];
  const nextItems = next || [];

  if (!prevItems.length) {
    return true;
  }

  if (diff.added.length / Math.max(nextItems.length, 1) > 0.8) {
    return true;
  }

  if (diff.removed.length / Math.max(prevItems.length, 1) > 0.8) {
    return true;
  }

  return false;
}

export function sortAddedByParentFirst<T extends { id: string | number }>(items: T[]): T[] {
  if (items.length <= 1) return items;

  const idSet = new Set(items.map(item => item.id));
  const sorted: T[] = [];
  const visited = new Set<string | number>();
  const itemMap = new Map(items.map(item => [item.id, item]));

  function visit(item: T) {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    const parent = (item as any).parent;
    if (parent != null && idSet.has(parent)) {
      visit(itemMap.get(parent)!);
    }
    sorted.push(item);
  }

  items.forEach(visit);
  return sorted;
}

export function patchStore<T extends { id: string | number }>(
  diff: DiffByIdResult<T>,
  operations: {
    add: (item: T) => void;
    update: (item: T) => void;
    remove: (id: string | number) => void;
  }
) {
  diff.removed.forEach(item => operations.remove(item.id));
  diff.added.forEach(operations.add);
  diff.updated.forEach(operations.update);
}
