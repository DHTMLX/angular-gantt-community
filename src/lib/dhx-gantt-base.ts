import {
  ApplicationRef,
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  ViewContainerRef,
  ChangeDetectorRef,
  EnvironmentInjector,
} from '@angular/core';

import { Gantt, type HtmlTemplatePolicy } from 'dhtmlx-gantt';

import type {
  AngularGanttEvents,
  TaskFilter,
  TaskId,
} from '../types/api';

import type {
  GanttStatic,
  GanttConfigOptions,
} from 'dhtmlx-gantt';

import type { AngularGanttTemplates } from '../types/angular-gantt-templates';
import { GanttTemplateInterceptor } from './ganttTemplateInterceptor';
import { GanttOptionsSync } from './helpers/ganttOptionsSync';
import { GanttCustomLightbox } from './helpers/ganttCustomLightbox';
import { GanttDataHandler } from './helpers/ganttDataHandler';
import { GanttEventsBridge } from './helpers/ganttEventsBridge';
import { GanttFilter } from './helpers/ganttFilter';

import type { Calendar } from './helpers/ganttCalendarsSync';
import type { CustomLightboxConfig } from './helpers/ganttCustomLightbox';

@Directive()
export abstract class DhxGanttBase implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('root', { static: true })
  private readonly rootElementRef!: ElementRef<HTMLElement>;

  @ViewChild('lightboxContainer', { read: ViewContainerRef, static: true })
  private lightboxContainer!: ViewContainerRef;

  @ViewChild('templateContainer', { read: ViewContainerRef, static: true })
  private templateContainer!: ViewContainerRef;

  @Input({ required: true })
  tasks: any[] = [];

  @Input({ required: true })
  links: any[] = [];

  @Input()
  config: Partial<GanttConfigOptions> | null = null;

  @Input()
  templates: AngularGanttTemplates | null = null;

  @Input()
  plugins: Record<string, any> | null = null;

  @Input()
  calendars: Calendar[] | null = null;

  @Input()
  locale: string | null = null;

  @Input()
  theme: string | null = null;

  @Input()
  events: AngularGanttEvents | null = null;

  @Input()
  customLightbox: CustomLightboxConfig | null = null;

  @Input()
  filter: TaskFilter = null;

  /**
   * Controls how string values returned from template functions are rendered
   * ("basic-sanitize" by default; "escape" | "unsafe-html" | a custom sanitizer).
   * Per-template control is available via the `allowRawHTML` helper.
   */
  @Input()
  htmlTemplatePolicy: HtmlTemplatePolicy = 'basic-sanitize';

  @Output()
  readonly ready = new EventEmitter<{ instance: GanttStatic }>();

  instance: GanttStatic | null = null;

  protected isInitialized = false;
  abstract data: any;
  private optionsSync: GanttOptionsSync | null = null;
  private dataHandler: GanttDataHandler | null = null;
  private eventsBridge: GanttEventsBridge | null = null;
  private filterHelper: GanttFilter | null = null;
  private lightboxHelper: GanttCustomLightbox | null = null;
  private templateInterceptor: GanttTemplateInterceptor | null = null;

  protected abstract getEntityBucket(entity: string): 'tasks' | 'links' | 'resources' | 'resourceAssignments' | undefined;
  protected abstract initializeEditionData(): void;
  protected abstract initializeEditionFilter(): void;
  protected abstract initializeEditionCalendars(): void;
  protected abstract updateEdition(changes: SimpleChanges): void;
  protected abstract destroyEditionBeforeInstance(): void;
  protected abstract destroyEditionAfterInstance(): void;

  constructor(
    protected readonly ngZone: NgZone,
    private readonly applicationRef: ApplicationRef,
    private environmentInjector: EnvironmentInjector,
    private cdr: ChangeDetectorRef
  ) {}

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      this.initialize();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.isInitialized || !this.instance) {
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      if (changes['customLightbox']) {
        this.lightboxHelper?.applyConfig(this.customLightbox);
      }
      if (changes['data']) {
        this.dataHandler?.applyConfig(this.data);
      }
      if (changes['events']) {
        this.eventsBridge?.applyEvents(this.events);
      }
      if (changes['htmlTemplatePolicy'] && this.templateInterceptor) {
        this.templateInterceptor.htmlTemplatePolicy = this.htmlTemplatePolicy;
      }
      this.optionsSync?.applyUpdates(changes, {
        config: this.config,
        templates: this.templates,
        plugins: this.plugins,
        locale: this.locale,
        theme: this.theme,
      });
      if (changes['filter']) {
        this.filterHelper?.applyFilter(this.filter);
      }
      this.updateEdition(changes);
    });
  }

  ngOnDestroy(): void {
    this.ngZone.runOutsideAngular(() => {
      this.dataHandler?.destroy();
      this.eventsBridge?.destroy();
      this.filterHelper?.destroy();
      this.destroyEditionBeforeInstance();
      this.lightboxHelper?.destroy();
      this.templateInterceptor?.destroy();
      this.templateInterceptor = null;

      if (this.instance) {
        try {
          this.instance.destructor();
        } catch {
          // ignore
        }
      }
      this.instance = null;
      this.isInitialized = false;

      this.destroyEditionAfterInstance();

      this.optionsSync = null;
      this.dataHandler = null;
      this.eventsBridge = null;
      this.filterHelper = null;
      this.lightboxHelper = null;
    });
  }

  handleCustomSave(updatedTask: any): void {
    this.lightboxHelper?.handleCustomSave(updatedTask, this.customLightbox);
  }

  handleCustomCancel(): void {
    this.lightboxHelper?.handleCustomCancel(this.customLightbox);
  }

  handleCustomDelete(id: TaskId): void {
    this.lightboxHelper?.handleCustomDelete(id, this.customLightbox);
  }

  private safeReinitFromOptionsSync(): void {
    if (!this.instance || (this.instance as any).$destroyed) {
      return;
    }

    const container = this.rootElementRef?.nativeElement;
    if (!container || !container.isConnected) {
      return;
    }

    this.instance.init(container);
  }

  private initialize(): void {
    const container = this.rootElementRef.nativeElement;

    this.instance = Gantt.getGanttInstance() as unknown as GanttStatic;
    (this.instance.config as any).deepcopy_on_parse = true;

    this.templateInterceptor = new GanttTemplateInterceptor({
      environmentInjector: this.environmentInjector,
      applicationRef: this.applicationRef,
      ngZone: this.ngZone,
      templateViewContainer: this.templateContainer,
    });
    this.templateInterceptor.htmlTemplatePolicy = this.htmlTemplatePolicy;
    this.templateInterceptor.setup(this.instance);

    this.lightboxHelper = new GanttCustomLightbox(this.instance, {
      environmentInjector: this.environmentInjector,
      lightboxContainer: this.lightboxContainer,
      cdr: this.cdr,
      ngZone: this.ngZone,
    });
    if (this.customLightbox) {
      this.lightboxHelper.applyConfig(this.customLightbox);
    }

    this.optionsSync = new GanttOptionsSync(this.instance, {
      reinit: () => this.safeReinitFromOptionsSync(),
    });
    this.optionsSync.applyInitial({
      config: this.config,
      templates: this.templates,
      plugins: this.plugins,
      locale: this.locale,
      theme: this.theme,
    });

    this.eventsBridge = new GanttEventsBridge(this.instance);
    if (this.events) {
      this.eventsBridge.applyEvents(this.events);
    }

    this.instance.init(container);

    this.dataHandler = new GanttDataHandler(this.instance, (entity) => this.getEntityBucket(entity));
    if (this.data) {
      this.dataHandler.applyConfig(this.data);
    }



    this.initializeEditionData();

    this.filterHelper = new GanttFilter(this.instance);
    this.filterHelper.applyFilter(this.filter);

    this.initializeEditionFilter();
    this.initializeEditionCalendars();

    this.isInitialized = true;

    this.ngZone.run(() => {
      if (this.instance) {
        this.ready.emit({ instance: this.instance });
        this.instance.render();
      }
    });
  }
}
