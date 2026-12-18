import {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  NgZone,
  ViewContainerRef,
  createComponent,
} from '@angular/core';

import { applyTemplatePolicy, type GanttStatic, type HtmlTemplatePolicy } from 'dhtmlx-gantt';

import {
  ANGULAR_TEMPLATE_COMPONENT_MARKER,
  type AngularTemplateRenderable,
  isAngularTemplateRenderable,
} from '../types/template-components';

type TemplateFunction = (...args: any[]) => any;

interface ExternalRenderAdapter {
  isElement: (element: unknown) => boolean;
  renderElement: (element: unknown, container: HTMLElement) => void;
}

interface MountedComponentEntry {
  componentRef: ComponentRef<any>;
  container: HTMLElement;
  descriptor: AngularTemplateRenderable;
  inputKeys: Set<string>;
  attachmentMode: 'applicationRef' | 'viewContainer';
}

interface PendingRegistration {
  id: string;
  descriptor: AngularTemplateRenderable;
}

type CreateComponentFn = typeof createComponent;

export interface GanttTemplateInterceptorDeps {
  environmentInjector: EnvironmentInjector;
  applicationRef: ApplicationRef;
  ngZone: NgZone;
  templateViewContainer?: ViewContainerRef;
  createComponentFn?: CreateComponentFn;
  documentRef?: Document;
  requestAnimationFrameFn?: (callback: FrameRequestCallback) => number;
  cancelAnimationFrameFn?: (handle: number) => void;
}

const INTERCEPTED_TEMPLATE_MARKER = '__dhxAngularTemplateIntercepted';

export class GanttTemplateInterceptor {
  private ganttInstance: GanttStatic | null = null;

  private beforeRenderEventId: string | null = null;
  private onDestroyEventId: string | null = null;
  private rafId: number | null = null;

  private componentIdSeed = Math.random().toString(36).slice(2);
  private componentId = 0;

  private warnedInvalidDescriptor = false;
  private destroyed = false;

  /**
   * How string results from template functions are rendered. Kept in sync with
   * the component's `htmlTemplatePolicy` input. Defaults to allowlist sanitizing.
   */
  htmlTemplatePolicy: HtmlTemplatePolicy = 'basic-sanitize';

  private readonly pendingRegistrations: PendingRegistration[] = [];
  private readonly registrations = new Map<string, AngularTemplateRenderable>();
  private readonly mountedComponents = new Map<string, MountedComponentEntry>();

  private delegatedExternalRender: ExternalRenderAdapter | null = null;
  private readonly externalRenderAdapter: ExternalRenderAdapter;

  private readonly createComponentFn: CreateComponentFn;
  private readonly documentRef: Document | null;
  private readonly requestAnimationFrameFn: (callback: FrameRequestCallback) => number;
  private readonly cancelAnimationFrameFn: (handle: number) => void;

  constructor(private readonly deps: GanttTemplateInterceptorDeps) {
    this.createComponentFn = deps.createComponentFn ?? createComponent;
    this.documentRef = deps.documentRef ?? (typeof document !== 'undefined' ? document : null);
    this.requestAnimationFrameFn = deps.requestAnimationFrameFn ?? this.defaultRequestAnimationFrame;
    this.cancelAnimationFrameFn = deps.cancelAnimationFrameFn ?? this.defaultCancelAnimationFrame;

    this.externalRenderAdapter = {
      isElement: (element: unknown) => this.isExternalRenderableElement(element),
      renderElement: (element: unknown, container: HTMLElement) => this.renderExternalElement(element, container),
    };
  }

  setup(ganttInstance: GanttStatic): void {
    if (!ganttInstance || this.ganttInstance === ganttInstance) {
      return;
    }

    this.destroyed = false;
    this.ganttInstance = ganttInstance;

    this.ensureExternalRenderAdapter();

    this.beforeRenderEventId = this.ganttInstance.attachEvent('onBeforeGanttRender', () => {
      this.ensureExternalRenderAdapter();
      this.interceptAllTemplates();
      this.scheduleFlush();
      return true;
    });

    this.onDestroyEventId = this.ganttInstance.attachEvent('onDestroy', () => {
      this.destroy();
      return true;
    });
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    if (this.rafId !== null) {
      this.cancelAnimationFrameFn(this.rafId);
      this.rafId = null;
    }

    for (const id of Array.from(this.mountedComponents.keys())) {
      this.unmountComponent(id);
    }

    this.pendingRegistrations.length = 0;
    this.registrations.clear();

    if (this.ganttInstance) {
      try {
        if (this.beforeRenderEventId) {
          this.ganttInstance.detachEvent(this.beforeRenderEventId);
        }
        if (this.onDestroyEventId) {
          this.ganttInstance.detachEvent(this.onDestroyEventId);
        }
      } catch {
        // ignore
      }

      try {
        const config = (this.ganttInstance as any).config;
        if (config?.external_render === this.externalRenderAdapter) {
          config.external_render = this.delegatedExternalRender ?? undefined;
        }
      } catch {
        // ignore
      }
    }

    this.beforeRenderEventId = null;
    this.onDestroyEventId = null;
    this.ganttInstance = null;
  }

  interceptTemplate<T extends TemplateFunction>(originalTemplateFunction: T): T {
    if (typeof originalTemplateFunction !== 'function') {
      return originalTemplateFunction;
    }

    if ((originalTemplateFunction as any)[INTERCEPTED_TEMPLATE_MARKER]) {
      return originalTemplateFunction;
    }

    const interceptor = this;

    const interceptedTemplate = function (this: unknown, ...args: Parameters<T>) {
      let result = originalTemplateFunction.apply(this, args as unknown as any[]);
      return interceptor.renderTemplateResult(result, originalTemplateFunction);
    } as T;

    (interceptedTemplate as any)[INTERCEPTED_TEMPLATE_MARKER] = true;

    Object.keys(originalTemplateFunction).forEach((key) => {
      (interceptedTemplate as any)[key] = (originalTemplateFunction as any)[key];
    });
    return interceptedTemplate;
  }

  interceptAllTemplates(): void {
    if (!this.ganttInstance || this.destroyed) {
      return;
    }

    const gantt = this.ganttInstance as any;

    const templates = gantt.templates;
    if (templates && typeof templates === 'object') {
      Object.keys(templates).forEach((templateName) => {
        const template = templates[templateName];
        if (typeof template === 'function') {
          templates[templateName] = this.interceptTemplate(template);
        }
      });
    }

    const scales = gantt.config?.scales;
    if (Array.isArray(scales)) {
      scales.forEach((scale: any) => {
        if (typeof scale?.format === 'function') {
          scale.format = this.interceptTemplate(scale.format);
        }
      });
    }

    const columns = gantt.config?.columns;
    if (Array.isArray(columns)) {
      columns.forEach((column: any) => {
        if (typeof column?.template === 'function') {
          column.template = this.interceptTemplate(column.template);
        }
      });
    }

    if (gantt.$layout?._eachChild) {
      gantt.$layout._eachChild((cell: any) => {
        if (cell?.$config?.templates) {
          Object.keys(cell.$config.templates).forEach((templateName) => {
            const template = cell.$config.templates[templateName];
            if (typeof template === 'function') {
              cell.$config.templates[templateName] = this.interceptTemplate(template);
            }
          });
        }

        const nestedConfig = cell?.$config?.config;
        if (nestedConfig?.scales && Array.isArray(nestedConfig.scales)) {
          nestedConfig.scales.forEach((scale: any) => {
            if (typeof scale?.format === 'function') {
              scale.format = this.interceptTemplate(scale.format);
            }
          });
        }

        if (nestedConfig?.columns && Array.isArray(nestedConfig.columns)) {
          nestedConfig.columns.forEach((column: any) => {
            if (typeof column?.template === 'function') {
              column.template = this.interceptTemplate(column.template);
            }
          });
        }
      });
    }
  }

  scheduleFlush(): void {
    if (this.rafId !== null || this.destroyed) {
      return;
    }

    this.rafId = this.requestAnimationFrameFn(() => {
      this.rafId = null;
      this.flushAndMount();
    });
  }

  flushAndMount(): void {
    if (this.destroyed) {
      return;
    }

    if (this.pendingRegistrations.length) {
      this.pendingRegistrations.forEach(({ id, descriptor }) => {
        this.registrations.set(id, descriptor);
      });
      this.pendingRegistrations.length = 0;
    }

    this.registrations.forEach((descriptor, id) => {
      this.mountDescriptorById(id, descriptor);
    });

    this.cleanupDetached();
  }

  cleanupDetached(): void {
    if (!this.documentRef) {
      return;
    }

    this.registrations.forEach((_descriptor, id) => {
      const container = this.documentRef!.getElementById(id);
      if (!container || !container.isConnected) {
        this.registrations.delete(id);
        this.unmountComponent(id);
      }
    });

    this.mountedComponents.forEach((entry, id) => {
      const container = this.documentRef!.getElementById(id);
      if (!container || !container.isConnected || container !== entry.container) {
        this.unmountComponent(id);
      }
    });
  }

  private ensureExternalRenderAdapter(): void {
    if (!this.ganttInstance) {
      return;
    }

    const config = (this.ganttInstance as any).config;
    if (!config) {
      return;
    }

    const currentExternalRender = config.external_render;
    if (currentExternalRender !== this.externalRenderAdapter) {
      if (currentExternalRender) {
        this.delegatedExternalRender = currentExternalRender;
      }
      config.external_render = this.externalRenderAdapter;
    }
  }

  private renderTemplateResult(result: unknown, templateFn?: unknown): unknown {
    if (isAngularTemplateRenderable(result)) {
      const id = this.createId('angular-template-component');
      this.pendingRegistrations.push({ id, descriptor: result });
      this.scheduleFlush();
      return `<div id="${id}" data-dhx-angular-template="true"></div>`;
    }

    if (this.isInvalidAngularDescriptor(result)) {
      this.warnInvalidDescriptor();
      return '';
    }

    // String results are subject to the HTML template policy (sanitize by
    // default); component descriptors and other values pass through unchanged.
    if (typeof result === 'string') {
      return applyTemplatePolicy(result, this.htmlTemplatePolicy, templateFn);
    }

    return result;
  }

  private isExternalRenderableElement(element: unknown): boolean {
    if (isAngularTemplateRenderable(element)) {
      return true;
    }

    if (this.isInvalidAngularDescriptor(element)) {
      return true;
    }

    const delegate = this.delegatedExternalRender;
    if (delegate?.isElement) {
      return Boolean(delegate.isElement(element));
    }

    return false;
  }

  private renderExternalElement(element: unknown, container: HTMLElement): void {
    if (isAngularTemplateRenderable(element)) {
      const id = this.ensureContainerId(container);
      this.pendingRegistrations.push({ id, descriptor: element });
      this.scheduleFlush();
      return;
    }

    if (this.isInvalidAngularDescriptor(element)) {
      this.warnInvalidDescriptor();
      return;
    }

    const delegate = this.delegatedExternalRender;
    if (delegate?.renderElement) {
      delegate.renderElement(element, container);
    }
  }

  private mountDescriptorById(
    id: string,
    descriptor: AngularTemplateRenderable,
    preferredContainer?: HTMLElement
  ): void {
    const container = preferredContainer ?? this.documentRef?.getElementById(id);
    if (!container || !container.isConnected || this.destroyed) {
      return;
    }

    const existingEntry = this.mountedComponents.get(id);
    if (existingEntry && existingEntry.container !== container) {
      this.unmountComponent(id);
    }

    const currentEntry = this.mountedComponents.get(id);
    if (currentEntry && currentEntry.descriptor.component === descriptor.component) {
      currentEntry.descriptor = descriptor;
      currentEntry.container = container;
      this.applyInputs(currentEntry.componentRef, descriptor.inputs, currentEntry.inputKeys);
      if (!NgZone.isInAngularZone()) {
        currentEntry.componentRef.changeDetectorRef?.detectChanges();
      }
      return;
    }

    if (currentEntry) {
      this.unmountComponent(id);
    }

    const { componentRef, attachmentMode } = this.createAndAttachComponent(descriptor, container);

    const inputKeys = new Set<string>();
    this.applyInputs(componentRef, descriptor.inputs, inputKeys);
    if (!NgZone.isInAngularZone()) {
      componentRef.changeDetectorRef?.detectChanges();
    }

    this.mountedComponents.set(id, {
      componentRef,
      container,
      descriptor,
      inputKeys,
      attachmentMode,
    });
  }

  private createAndAttachComponent(
    descriptor: AngularTemplateRenderable,
    container: HTMLElement
  ): { componentRef: ComponentRef<any>; attachmentMode: MountedComponentEntry['attachmentMode'] } {
    const templateViewContainer = this.deps.templateViewContainer;

    if (templateViewContainer) {
      const componentRef = this.deps.ngZone.run(() =>
        templateViewContainer.createComponent(descriptor.component, {
          environmentInjector: this.deps.environmentInjector,
        })
      );

      this.moveComponentHostToContainer(componentRef, container);
      return { componentRef, attachmentMode: 'viewContainer' };
    }

    const componentRef = this.deps.ngZone.run(() =>
      this.createComponentFn(descriptor.component, {
        environmentInjector: this.deps.environmentInjector,
        hostElement: container,
      })
    );

    this.deps.ngZone.run(() => {
      this.deps.applicationRef.attachView(componentRef.hostView);
    });

    return { componentRef, attachmentMode: 'applicationRef' };
  }

  private moveComponentHostToContainer(componentRef: ComponentRef<any>, container: HTMLElement): void {
    const hostElement = componentRef.location?.nativeElement;
    if (hostElement instanceof HTMLElement && hostElement.parentElement !== container) {
      container.appendChild(hostElement);
    }
  }

  private applyInputs(
    componentRef: ComponentRef<any>,
    inputs: Record<string, unknown> | undefined,
    trackedInputKeys: Set<string>
  ): void {
    const inputEntries = Object.entries(inputs ?? {});
    const nextKeys = new Set(inputEntries.map(([key]) => key));

    if (typeof componentRef.setInput === 'function') {
      trackedInputKeys.forEach((key) => {
        if (!nextKeys.has(key)) {
          componentRef.setInput(key, undefined);
        }
      });

      inputEntries.forEach(([key, value]) => {
        componentRef.setInput(key, value);
      });
    } else {
      trackedInputKeys.forEach((key) => {
        if (!nextKeys.has(key)) {
          (componentRef.instance as Record<string, unknown>)[key] = undefined;
        }
      });

      inputEntries.forEach(([key, value]) => {
        (componentRef.instance as Record<string, unknown>)[key] = value;
      });
    }

    trackedInputKeys.clear();
    nextKeys.forEach((key) => trackedInputKeys.add(key));
  }

  private ensureContainerId(container: HTMLElement): string {
    if (container.id) {
      return container.id;
    }

    const id = this.createId('angular-external-render');
    container.id = id;
    return id;
  }

  private unmountComponent(id: string): void {
    const mountedEntry = this.mountedComponents.get(id);
    if (!mountedEntry) {
      return;
    }

    if (mountedEntry.attachmentMode === 'applicationRef') {
      try {
        this.deps.ngZone.run(() => {
          this.deps.applicationRef.detachView(mountedEntry.componentRef.hostView);
        });
      } catch {
        // ignore
      }
    }

    try {
      this.deps.ngZone.run(() => {
        mountedEntry.componentRef.destroy();
      });
    } catch {
      // ignore
    }

    this.mountedComponents.delete(id);
  }

  private isInvalidAngularDescriptor(value: unknown): boolean {
    if (!value || typeof value !== 'object') {
      return false;
    }
    return (value as any)[ANGULAR_TEMPLATE_COMPONENT_MARKER] === true && !isAngularTemplateRenderable(value);
  }

  private warnInvalidDescriptor(): void {
    if (this.warnedInvalidDescriptor) {
      return;
    }
    this.warnedInvalidDescriptor = true;
    console.warn(
      '[dhx-gantt] Invalid Angular template descriptor. Use templateComponent(Component, inputs).'
    );
  }

  private createId(prefix: string): string {
    return `${prefix}-${this.componentIdSeed}-${this.componentId++}`;
  }

  private defaultRequestAnimationFrame(callback: FrameRequestCallback): number {
    if (typeof requestAnimationFrame === 'function') {
      return requestAnimationFrame(callback);
    }

    return setTimeout(() => callback(Date.now()), 16) as unknown as number;
  }

  private defaultCancelAnimationFrame(handle: number): void {
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(handle);
      return;
    }

    clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
  }
}
