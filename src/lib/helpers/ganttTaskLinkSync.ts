import type { GanttStatic } from 'dhtmlx-gantt';
import { cloneDeep, isEqual } from 'lodash-es';
import { diffById, findRemovedItems, mergeArrays, patchStore, shouldReset, sortAddedByParentFirst } from '../dataHelpers/diffById';

interface TaskLinkHooks {
  changed: boolean;
  beforeReset(): void;
  beforePatch(): void;
  parse(dataset: any): void;
  afterPatch(): void;
}

export class GanttTaskLinkSync {
  private prevTasks: any[] = [];
  private prevLinks: any[] = [];

  constructor(private readonly gantt: GanttStatic) {}

  parseInitial(tasks: any[], links: any[], beforeParse: () => void = () => {}, afterParse: () => void = () => {}): void {
    const gantt = this.gantt as any;

    const tasksArray = Array.isArray(tasks) ? tasks : [];
    const linksArray = Array.isArray(links) ? links : [];

    this.prevTasks = tasksArray;
    this.prevLinks = linksArray;

    beforeParse();
    gantt.parse({ data: tasksArray, links: linksArray });
    afterParse();
  }

  applyUpdates(tasks: any[], links: any[], hooks?: TaskLinkHooks): void {
    const gantt = this.gantt as any;

    const nextTasks = Array.isArray(tasks) ? tasks : [];
    const nextLinks = Array.isArray(links) ? links : [];
    const tasksChanged = !isEqual(this.prevTasks, nextTasks);
    const linksChanged = !isEqual(this.prevLinks, nextLinks);
    if (!(tasksChanged || linksChanged || hooks?.changed)) return;

    let resetTasks = false;
    let resetLinks = false;
    const previousTasksById = new Map(this.prevTasks.map(task => [task.id, task]));

    let tasksDiff: { added: any[]; removed: any[]; updated: any[] } = { added: [], removed: [], updated: [] };
    let linksDiff: { added: any[]; removed: any[]; updated: any[] } = { added: [], removed: [], updated: [] };

    if (tasksChanged) {
      tasksDiff = diffById(this.prevTasks, nextTasks);
      const localRemovedTasks = findRemovedItems(gantt.$data.tasksStore.getItems(), nextTasks);
      if (localRemovedTasks.length) {
        tasksDiff.removed = mergeArrays(tasksDiff.removed, localRemovedTasks);
      }
      resetTasks = shouldReset(this.prevTasks, nextTasks, tasksDiff);
    }

    if (linksChanged) {
      linksDiff = diffById(this.prevLinks, nextLinks);
      const localRemovedLinks = findRemovedItems(gantt.$data.linksStore.getItems(), nextLinks);
      if (localRemovedLinks.length) {
        linksDiff.removed = mergeArrays(linksDiff.removed, localRemovedLinks);
      }
      resetLinks = shouldReset(this.prevLinks, nextLinks, linksDiff);
    }

    this.prevTasks = nextTasks;
    this.prevLinks = nextLinks;
    hooks?.beforeReset();

    if (resetTasks) {
      gantt.$data.tasksStore.clearAll();
    }
    if (resetLinks) {
      gantt.$data.linksStore.clearAll();
    }

    hooks?.beforePatch();

    if (resetTasks || resetLinks) {
      const dataset: any = {};
      if (resetTasks) {
        dataset.data = nextTasks;
      }
      if (resetLinks) {
        dataset.links = nextLinks;
      }

      if (hooks) {
        hooks.parse(dataset);
      } else {
        gantt.parse(dataset);
      }
    }

    if (!resetTasks || !resetLinks) {
      gantt.batchUpdate(() => {
        gantt.silent(() => {
          if (tasksChanged && !resetTasks) {
            const taskStore = gantt.getDatastore("task");
            const initTask = taskStore.$initItem.bind(taskStore);
            // same rule as on load
            const getOpenOnLoad = (open: any) => (open !== undefined ? open : gantt.config.open_tree_initially);
            // like on load, a defined `open` counts by its truthiness
            const toOpenState = (open: any) => (open === undefined ? undefined : !!open);
            const prepareTaskForUpdate = (task: any) => {
              const taskClone = cloneDeep(task);
              const previousTask = previousTasksById.get(task.id);
              if (!gantt.isTaskExists(task.id)) {
                // addTask() runs $initItem itself
                if (!previousTask) taskClone.$open = getOpenOnLoad(taskClone.open);
                return taskClone;
              }

              const nextOpen = toOpenState(taskClone.open);
              const prepared = initTask(taskClone);
              const liveTask = gantt.getTask(task.id);
              // $initItem resets the link references, and silent link updates don't rebuild them
              prepared.$source = Array.isArray(liveTask.$source) ? [...liveTask.$source] : [];
              prepared.$target = Array.isArray(liveTask.$target) ? [...liveTask.$target] : [];
              // the prop's `open` applies when it is new or changed; otherwise the user's state stays
              const isOpenCommand = nextOpen !== undefined && (!previousTask || nextOpen !== toOpenState(previousTask.open));
              prepared.$open = isOpenCommand ? nextOpen : liveTask.$open;
              return prepared;
            };

            tasksDiff.added = sortAddedByParentFirst(tasksDiff.added);
            patchStore(tasksDiff, {
              add: (task: any) => {
                try {
                  if (!gantt.isTaskExists(task.id)) {
                    gantt.addTask(prepareTaskForUpdate(task), task.parent);
                  } else {
                    gantt.updateTask(task.id, prepareTaskForUpdate(task));
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to add task:', task.id, e);
                }
              },
              update: (task: any) => {
                try {
                  if (!gantt.isTaskExists(task.id)) {
                    gantt.addTask(prepareTaskForUpdate(task), task.parent);
                  } else {
                    gantt.updateTask(task.id, prepareTaskForUpdate(task));
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to update task:', task.id, e);
                }
              },
              remove: (id: string | number) => {
                try {
                  if (gantt.isTaskExists(id)) {
                    gantt.deleteTask(id);
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to remove task:', id, e);
                }
              }
            });
          }

          if (linksChanged && !resetLinks) {
            const linkStore = gantt.getDatastore("link");
            const initLink = linkStore.$initItem.bind(linkStore);

            patchStore(linksDiff, {
              add: (link: any) => {
                try {
                  if (!gantt.isLinkExists(link.id)) {
                    gantt.addLink(cloneDeep(link));
                  } else {
                    gantt.updateLink(link.id, initLink(cloneDeep(link)));
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to add link:', link.id, e);
                }
              },
              update: (link: any) => {
                try {
                  if (!gantt.isLinkExists(link.id)) {
                    gantt.addLink(cloneDeep(link));
                  } else {
                    gantt.updateLink(link.id, initLink(cloneDeep(link)));
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to update link:', link.id, e);
                }
              },
              remove: (id: string | number) => {
                try {
                  if (gantt.isLinkExists(id)) {
                    gantt.deleteLink(id);
                  }
                } catch (e) {
                  if (typeof ngDevMode === 'undefined' || ngDevMode) console.warn('[dhx-gantt] Failed to remove link:', id, e);
                }
              }
            });
          }
        });
      });
    }

    hooks?.afterPatch();
  }

  destroy(): void {
    this.prevTasks = [];
    this.prevLinks = [];
  }
}
