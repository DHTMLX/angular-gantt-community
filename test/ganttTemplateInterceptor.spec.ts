import { NgZone } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GanttTemplateInterceptor } from '../src/lib/ganttTemplateInterceptor';
import { templateComponent } from '../src/types/template-components';

class FakeTemplateComponent {}

type MockEvent = {
  name: string;
  handler: (...args: any[]) => any;
};

function createMockGantt(templates: Record<string, (...args: any[]) => any> = {}) {
  const events = new Map<string, MockEvent>();
  let eventSeq = 0;

  return {
    templates,
    config: {
      scales: [],
      columns: [],
      external_render: undefined,
    },
    attachEvent(name: string, handler: (...args: any[]) => any): string {
      const id = `e${eventSeq++}`;
      events.set(id, { name, handler });
      return id;
    },
    detachEvent(id: string): void {
      events.delete(id);
    },
    trigger(name: string, ...args: any[]): void {
      for (const event of events.values()) {
        if (event.name === name) {
          event.handler(...args);
        }
      }
    },
  } as any;
}

function createFakeComponentRef(options: any = {}) {
  const hostElement = document.createElement('fake-template-component');

  return {
    instance: {},
    hostView: {},
    location: { nativeElement: hostElement },
    setInput: vi.fn(),
    changeDetectorRef: { detectChanges: vi.fn() },
    destroy: vi.fn(),
    __options: options,
  } as any;
}

function createHarness(options: { withTemplateViewContainer?: boolean } = {}) {
  let rafCallback: FrameRequestCallback | null = null;
  const withTemplateViewContainer = options.withTemplateViewContainer ?? true;

  const createComponentFn = vi.fn((_component: any, options: any) => {
    return createFakeComponentRef(options);
  });

  const templateViewContainer = withTemplateViewContainer
    ? ({
        createComponent: vi.fn((_component: any, options: any) => createFakeComponentRef(options)),
      } as any)
    : undefined;

  const applicationRef = {
    attachView: vi.fn(),
    detachView: vi.fn(),
  } as any;

  const requestAnimationFrameFn = vi.fn((callback: FrameRequestCallback) => {
    rafCallback = callback;
    return 1;
  });

  const cancelAnimationFrameFn = vi.fn();
  const ngZone = {
    run: vi.fn((fn: () => unknown) => fn()),
  } as any;

  const interceptor = new GanttTemplateInterceptor({
    environmentInjector: {} as any,
    applicationRef,
    ngZone,
    templateViewContainer,
    createComponentFn,
    documentRef: document,
    requestAnimationFrameFn,
    cancelAnimationFrameFn,
  });

  return {
    interceptor,
    createComponentFn,
    templateViewContainer,
    applicationRef,
    ngZone,
    requestAnimationFrameFn,
    cancelAnimationFrameFn,
    flushRaf: () => {
      if (rafCallback) {
        const callback = rafCallback;
        rafCallback = null;
        callback(0);
      }
    },
  };
}

function getPlaceholderId(placeholderHtml: string): string {
  const match = placeholderHtml.match(/id="([^"]+)"/);
  if (!match) {
    throw new Error(`Could not extract placeholder id from: ${placeholderHtml}`);
  }
  return match[1];
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('GanttTemplateInterceptor', () => {
  it('mounts a component returned from an intercepted template', () => {
    const { interceptor, createComponentFn, templateViewContainer, applicationRef, flushRaf } = createHarness();
    const gantt = createMockGantt({
      task_text: () => templateComponent(FakeTemplateComponent, { value: 'task-text' }),
    });

    interceptor.setup(gantt);
    gantt.trigger('onBeforeGanttRender');

    const placeholder = gantt.templates.task_text(new Date(), new Date(), {});
    const id = getPlaceholderId(placeholder);
    const container = document.createElement('div');
    container.id = id;
    document.body.appendChild(container);

    flushRaf();

    const componentRef = templateViewContainer.createComponent.mock.results[0].value;
    expect(templateViewContainer.createComponent).toHaveBeenCalledTimes(1);
    expect(componentRef.location.nativeElement.parentElement).toBe(container);
    expect(createComponentFn).not.toHaveBeenCalled();
    expect(applicationRef.attachView).not.toHaveBeenCalled();
  });

  it('mounts through external_render adapter for component descriptors', () => {
    const { interceptor, createComponentFn, templateViewContainer, applicationRef, flushRaf } = createHarness();
    const gantt = createMockGantt();

    interceptor.setup(gantt);

    const container = document.createElement('div');
    document.body.appendChild(container);

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 42 }),
      container
    );

    expect(container.id).toBeTruthy();
    expect(createComponentFn).not.toHaveBeenCalled();
    expect(templateViewContainer.createComponent).not.toHaveBeenCalled();

    flushRaf();

    const componentRef = templateViewContainer.createComponent.mock.results[0].value;
    expect(templateViewContainer.createComponent).toHaveBeenCalledTimes(1);
    expect(componentRef.location.nativeElement.parentElement).toBe(container);
    expect(createComponentFn).not.toHaveBeenCalled();
    expect(applicationRef.attachView).not.toHaveBeenCalled();
  });

  it('falls back to ApplicationRef mounting when no template view container is provided', () => {
    const { interceptor, createComponentFn, applicationRef, flushRaf } = createHarness({
      withTemplateViewContainer: false,
    });
    const gantt = createMockGantt();

    interceptor.setup(gantt);

    const container = document.createElement('div');
    document.body.appendChild(container);

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 42 }),
      container
    );

    flushRaf();

    expect(createComponentFn).toHaveBeenCalledTimes(1);
    expect((createComponentFn.mock.calls[0][1] as any).hostElement).toBe(container);
    expect(applicationRef.attachView).toHaveBeenCalledTimes(1);
  });

  it('cleans up components when containers are detached from DOM', () => {
    const { interceptor, templateViewContainer, applicationRef, flushRaf } = createHarness();
    const gantt = createMockGantt();

    interceptor.setup(gantt);

    const container = document.createElement('div');
    document.body.appendChild(container);

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 'cleanup' }),
      container
    );

    flushRaf();

    const componentRef = templateViewContainer.createComponent.mock.results[0].value;
    container.remove();
    interceptor.cleanupDetached();

    expect(applicationRef.detachView).not.toHaveBeenCalled();
    expect(componentRef.destroy).toHaveBeenCalledTimes(1);
  });

  it('destroys mounted components and cancels pending frame on destroy()', () => {
    const {
      interceptor,
      templateViewContainer,
      cancelAnimationFrameFn,
      requestAnimationFrameFn,
      flushRaf,
    } = createHarness();

    const gantt = createMockGantt({
      task_text: () => templateComponent(FakeTemplateComponent, { value: 'destroy-me' }),
    });

    interceptor.setup(gantt);

    const container = document.createElement('div');
    document.body.appendChild(container);
    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 'mounted' }),
      container
    );

    flushRaf();

    const mountedRef = templateViewContainer.createComponent.mock.results[0].value;

    // Schedule a new pending flush that destroy() should cancel.
    gantt.trigger('onBeforeGanttRender');
    gantt.templates.task_text(new Date(), new Date(), {});

    interceptor.destroy();

    expect(requestAnimationFrameFn).toHaveBeenCalledTimes(2);
    expect(cancelAnimationFrameFn).toHaveBeenCalledWith(1);
    expect(mountedRef.destroy).toHaveBeenCalled();
  });

  it('generates isolated placeholder ids per interceptor instance', () => {
    const harnessA = createHarness();
    const harnessB = createHarness();

    const ganttA = createMockGantt({
      task_text: () => templateComponent(FakeTemplateComponent, { value: 'A' }),
    });
    const ganttB = createMockGantt({
      task_text: () => templateComponent(FakeTemplateComponent, { value: 'B' }),
    });

    harnessA.interceptor.setup(ganttA);
    harnessB.interceptor.setup(ganttB);
    ganttA.trigger('onBeforeGanttRender');
    ganttB.trigger('onBeforeGanttRender');

    const idA = getPlaceholderId(ganttA.templates.task_text(new Date(), new Date(), {}));
    const idB = getPlaceholderId(ganttB.templates.task_text(new Date(), new Date(), {}));

    expect(idA).not.toBe(idB);
  });

  it('does not force immediate detectChanges in-zone on update path', () => {
    const { interceptor, templateViewContainer, flushRaf } = createHarness();
    const zoneSpy = vi.spyOn(NgZone, 'isInAngularZone').mockReturnValue(true);
    const gantt = createMockGantt();
    const container = document.createElement('div');
    document.body.appendChild(container);

    interceptor.setup(gantt);

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 1 }),
      container
    );

    flushRaf();

    const componentRef = templateViewContainer.createComponent.mock.results[0].value;
    const detectSpy = componentRef.changeDetectorRef.detectChanges as ReturnType<typeof vi.fn>;

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 2 }),
      container
    );

    flushRaf();

    expect(templateViewContainer.createComponent).toHaveBeenCalledTimes(1);
    expect(detectSpy).toHaveBeenCalledTimes(0);
    zoneSpy.mockRestore();
  });

  it('forces immediate detectChanges outside Angular zone on update path', () => {
    const { interceptor, templateViewContainer, flushRaf } = createHarness();
    const zoneSpy = vi.spyOn(NgZone, 'isInAngularZone').mockReturnValue(false);
    const gantt = createMockGantt();
    const container = document.createElement('div');
    document.body.appendChild(container);

    interceptor.setup(gantt);

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 1 }),
      container
    );

    flushRaf();

    const componentRef = templateViewContainer.createComponent.mock.results[0].value;
    const detectSpy = componentRef.changeDetectorRef.detectChanges as ReturnType<typeof vi.fn>;

    gantt.config.external_render.renderElement(
      templateComponent(FakeTemplateComponent, { value: 2 }),
      container
    );

    flushRaf();

    expect(templateViewContainer.createComponent).toHaveBeenCalledTimes(1);
    expect(detectSpy).toHaveBeenCalledTimes(2);
    zoneSpy.mockRestore();
  });
});
