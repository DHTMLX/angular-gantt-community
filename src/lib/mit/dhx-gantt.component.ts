import { ChangeDetectionStrategy, Component, Input, type SimpleChanges } from '@angular/core';
import type { AngularGanttDataConfig } from '../../types/api.mit';
import { getEntityBucket } from '../../types/api.mit';
import { DhxGanttBase } from '../dhx-gantt-base';
import { GanttCalendarsSync } from '../helpers/ganttCalendarsSync';
import { GanttTaskLinkSync } from '../helpers/ganttTaskLinkSync';
import { PRO_PLUGINS, warnProFeature } from './proFeatureWarning';

export type { Calendar } from '../helpers/ganttCalendarsSync';
export type { CustomLightboxConfig } from '../helpers/ganttCustomLightbox';

@Component({
  selector: 'dhx-gantt',
  standalone: true,
  imports: [],
  template: `
    <div #root class="dhx-gantt-root"></div>
    <ng-container #lightboxContainer></ng-container>
    <ng-container #templateContainer></ng-container>
  `,
  styles: [`
    :host {
      height: 100%;
    }

    .dhx-gantt-root {
      height: 100%;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DhxGanttComponent extends DhxGanttBase {
  @Input() data: AngularGanttDataConfig | null = null;

  private dataSync: GanttTaskLinkSync | null = null;
  private calendarsSync: GanttCalendarsSync | null = null;

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    this.ngZone.runOutsideAngular(() => this.warnUnavailable());
  }

  override ngOnChanges(changes: SimpleChanges): void {
    super.ngOnChanges(changes);
    if (this.isInitialized && (changes['plugins'] || changes['calendars'])) {
      this.ngZone.runOutsideAngular(() => this.warnUnavailable());
    }
  }

  protected getEntityBucket(entity: string) {
    return getEntityBucket(entity);
  }

  protected initializeEditionData(): void {
    this.dataSync = new GanttTaskLinkSync(this.instance!);
    this.dataSync.parseInitial(this.tasks, this.links);
  }

  protected initializeEditionFilter(): void {}

  protected initializeEditionCalendars(): void {
    this.calendarsSync = new GanttCalendarsSync(this.instance!);
    this.calendarsSync.parseInitial(this.calendars);
  }

  protected updateEdition(changes: SimpleChanges): void {
    this.dataSync?.applyUpdates(this.tasks, this.links);
    this.calendarsSync?.applyUpdates(changes, this.calendars);
  }

  protected destroyEditionBeforeInstance(): void {}

  protected destroyEditionAfterInstance(): void {
    this.dataSync?.destroy();
    this.calendarsSync?.destroy();
    this.dataSync = null;
    this.calendarsSync = null;
  }

  private warnUnavailable(): void {
    if (this.plugins) {
      for (const key in this.plugins) {
        if (PRO_PLUGINS.includes(key) && this.plugins[key]) warnProFeature(key);
      }
    }
    if (this.calendars?.length) warnProFeature('calendars');
  }
}
