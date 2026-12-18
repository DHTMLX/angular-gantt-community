import type { GanttStatic } from 'dhtmlx-gantt';
import type { AngularGanttDataConfig, BatchChanges } from '../../types/api';
import { createBatchQueueFlusher } from './ganttSaveBridge';

function isPromiseLike<T>(value: T | Promise<T>): value is Promise<T> {
  return !!value && typeof (value as Promise<T>).then === 'function';
}

export class GanttDataHandler {
  private dataProcessor: any = null;
  private batchQueueCancel: (() => void) | null = null;
  private loadedOnce = false;

  constructor(
    private readonly gantt: GanttStatic,
    private readonly getEntityBucket: (entity: string) => keyof BatchChanges | undefined
  ) {}

  applyConfig(config: AngularGanttDataConfig | null | undefined): void {
    this.destroyProcessor();
    if (!config) {
      return;
    }
    this.applyLoad(config);
    this.bindDataProcessor(config);
  }

  destroy(): void {
    this.destroyProcessor();
    this.loadedOnce = false;
  }

  private applyLoad(config: AngularGanttDataConfig): void {
    if (!config.load || this.loadedOnce) {
      return;
    }

    this.loadedOnce = true;
    const gantt = this.gantt as any;

    if (typeof config.load === 'function') {
      const result = config.load(gantt);
      if (isPromiseLike(result)) {
        result.then((dataset: any) => {
          if (dataset) {
            gantt.parse(dataset);
          }
        });
      } else if (result) {
        gantt.parse(result);
      }
      return;
    }

    gantt.load(config.load);
  }

  private bindDataProcessor(config: AngularGanttDataConfig): void {
    const gantt = this.gantt as any;

    if (typeof config.batchSave === 'function') {
      const batchSaveFn = config.batchSave;
      const queue = createBatchQueueFlusher((changes: BatchChanges) => batchSaveFn(changes), this.getEntityBucket);
      this.batchQueueCancel = queue.cancel;
      this.dataProcessor = gantt.createDataProcessor(
        (entity: string, action: string, data: any, id: string | number) => {
          queue.enqueue(entity, action, data, id);
        }
      );
      return;
    }

    if (config.save) {
      this.dataProcessor = gantt.createDataProcessor(config.save);
    }
  }

  private destroyProcessor(): void {
    if (this.batchQueueCancel) {
      this.batchQueueCancel();
      this.batchQueueCancel = null;
    }
    if (this.dataProcessor && typeof this.dataProcessor.destructor === 'function') {
      this.dataProcessor.destructor();
    }
    this.dataProcessor = null;
  }
}
