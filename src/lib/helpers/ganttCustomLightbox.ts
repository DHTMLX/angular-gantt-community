import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ComponentRef,
  EnvironmentInjector,
  NgZone,
  Type,
  ViewChild,
  ViewContainerRef,
  createComponent,
} from '@angular/core';

import type { GanttStatic } from 'dhtmlx-gantt';
import type { TaskId } from '../../types/api';
import { saveEditedTask } from './saveEditedTask';

export interface CustomLightboxConfig {
  component: Type<any>;
  onSave?: (data: { id: TaskId; task: any }) => void;
  onCancel?: () => void;
  onDelete?: (id: TaskId) => void;
}

export interface CustomLightboxDeps {
  environmentInjector: EnvironmentInjector;
  lightboxContainer: ViewContainerRef;
  cdr: ChangeDetectorRef;
  ngZone: NgZone;
}

export class GanttCustomLightbox {
  private originalShowLightbox: ((id: TaskId) => void) | null = null;
  private originalHideLightbox: (() => void) | null = null;
  private lightboxComponentRef: ComponentRef<any> | null = null;
  private lightboxData: { id: TaskId; task: any } | null = null;

  constructor(
    private readonly gantt: GanttStatic,
    private readonly deps: CustomLightboxDeps
  ) {}

  applyConfig(config: CustomLightboxConfig | null): void {
    if (config?.component) {
      if (!this.originalShowLightbox) {
        this.originalShowLightbox = this.gantt.showLightbox;
      }
      if (!this.originalHideLightbox) {
        this.originalHideLightbox = this.gantt.hideLightbox;
      }

      this.gantt.showLightbox = (id: TaskId) => {
        this.deps.ngZone.runOutsideAngular(() => {
          this.createLightboxComponent(id, config);
        });
      };

      this.gantt.hideLightbox = () => {
        this.deps.ngZone.runOutsideAngular(() => {
          this.destroyLightboxComponent();
        });
      };
    } else if (this.originalShowLightbox && this.originalHideLightbox) {
      this.gantt.showLightbox = this.originalShowLightbox;
      this.gantt.hideLightbox = this.originalHideLightbox;
    }
  }

  handleCustomSave(updatedTask: any, config: CustomLightboxConfig | null): void {
    if (!this.lightboxData) return;

    const { id, task } = this.lightboxData;
    // the form's values decide whether the task is new, as they did when assigned first
    const isNew = updatedTask && '$new' in updatedTask ? !!updatedTask.$new : !!task.$new;

    if (isNew) {
      Object.assign(task, updatedTask);
      delete task.$new;
      this.gantt.addTask(task, task.parent);
    } else {
      saveEditedTask(this.gantt, id, () => {
        Object.assign(task, updatedTask);
        this.gantt.updateTask(id);
      });
    }

    if (config?.onSave) {
      config.onSave({ id, task });
    }

    this.destroyLightboxComponent();
  }

  handleCustomCancel(config: CustomLightboxConfig | null): void {
    if (!this.lightboxData) return;

    const { task } = this.lightboxData;
    if (task.$new) {
      this.gantt.deleteTask(task.id);
    }

    if (config?.onCancel) {
      config.onCancel();
    }

    this.destroyLightboxComponent();
  }

  handleCustomDelete(id: TaskId, config: CustomLightboxConfig | null): void {
    if (id === null || id === undefined) return;

    this.gantt.deleteTask(id);

    if (config?.onDelete) {
      config.onDelete(id);
    }

    this.destroyLightboxComponent();
  }

  destroy(): void {
    this.destroyLightboxComponent();

    if (this.originalShowLightbox) {
      try { this.gantt.showLightbox = this.originalShowLightbox; } catch {}
    }
    if (this.originalHideLightbox) {
      try { this.gantt.hideLightbox = this.originalHideLightbox; } catch {}
    }

    this.originalShowLightbox = null;
    this.originalHideLightbox = null;
  }

  private createLightboxComponent(id: TaskId, config: CustomLightboxConfig): void {
    this.destroyLightboxComponent();
    if (!config.component) return;

    const task = this.gantt.getTask(id);
    this.lightboxData = { id, task };

    this.lightboxComponentRef = createComponent(config.component, {
      environmentInjector: this.deps.environmentInjector
    });

    this.deps.lightboxContainer.insert(this.lightboxComponentRef.hostView);

    Object.assign(this.lightboxComponentRef.instance, {
      data: this.lightboxData,
      gantt: this.gantt,
      onSave: (updatedTask: any) => this.handleCustomSave(updatedTask, config),
      onCancel: () => this.handleCustomCancel(config),
      onDelete: () => this.handleCustomDelete(id, config)
    });

    this.lightboxComponentRef.changeDetectorRef?.detectChanges();
    this.deps.cdr.detectChanges();
  }

  private destroyLightboxComponent(): void {
    if (this.lightboxComponentRef) {
      this.lightboxComponentRef.destroy();
      this.lightboxComponentRef = null;
    }
    this.deps.lightboxContainer.clear();
    this.lightboxData = null;
  }
}

// Helper overlay component (add this to your module or as standalone)
@Component({
  template: `
    <div class="custom-lightbox-overlay" (click)="onOverlayClick($event)">
      <div class="custom-lightbox-content">
        <ng-container #content></ng-container>
      </div>
    </div>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicOverlayComponent {
  @ViewChild('content', { read: ViewContainerRef, static: true }) contentView!: ViewContainerRef;

  onOverlayClick(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      this.onClose();
    }
  }

  onClose = () => {
    // Emit close event or call parent method
  };
}
