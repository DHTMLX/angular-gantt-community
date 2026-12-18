import '@angular/compiler';
import { SimpleChange } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { DhxGanttComponent } from '../../src/lib/mit/dhx-gantt.component';
import * as entry from '../../src/public-api.mit';
import { PRO_PLUGINS } from '../../src/lib/mit/proFeatureWarning';

describe('Angular MIT component', () => {
  it('accepts all supported inputs and ignores false PRO keys and empty calendars', async () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const zone = { run: (f: () => void) => f(), runOutsideAngular: (f: () => void) => f() };
    const component = new DhxGanttComponent(zone as any, {} as any, {} as any, {} as any);
    const root = document.createElement('div');
    document.body.appendChild(root);
    (component as any).rootElementRef = { nativeElement: root };
    (component as any).lightboxContainer = { clear() {} };
    (component as any).templateContainer = {};
    component.tasks = [{ id: 1, text: 'Task', start_date: '2026-01-05', duration: 1 }];
    component.links = [];
    component.config = { readonly: false };
    component.templates = { task_text: (_start, _end, task) => String(task.text) };
    component.plugins = { undo: false, marker: false };
    component.calendars = [];
    component.locale = 'en';
    component.theme = 'material';
    const batchSave = vi.fn();
    component.data = { batchSave };
    component.events = { onTaskClick: () => true };
    component.customLightbox = { component: class CustomLightbox {} };
    component.filter = () => true;
    component.htmlTemplatePolicy = 'escape';
    try {
      component.ngAfterViewInit();
      component.ngOnChanges({ config: new SimpleChange(null, component.config, false), data: new SimpleChange(null, component.data, false) });
      expect(component.instance?.getTaskCount()).toBe(1);
      component.instance!.addTask({ id: 2, text: 'Added', start_date: new Date(2026, 0, 6), duration: 1 });
      component.instance!.addLink({ id: 1, source: 1, target: 2, type: '0' });
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(batchSave).toHaveBeenCalled();
      expect(Object.keys(batchSave.mock.calls[0][0]).sort()).toEqual(['links', 'tasks']);
      expect(warnings.mock.calls.map(args => String(args[0])).filter(s => s.startsWith('[DHTMLX Gantt]'))).toEqual([]);
    } finally {
      component.ngOnDestroy();
      root.remove();
      warnings.mockRestore();
    }
  });
  it('mounts, updates and destroys on the MIT core and warns once per feature', () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const zone = { run: (f: () => void) => f(), runOutsideAngular: (f: () => void) => f() };
    const component = new DhxGanttComponent(zone as any, {} as any, {} as any, {} as any);
    const root = document.createElement('div');
    document.body.appendChild(root);
    (component as any).rootElementRef = { nativeElement: root };
    (component as any).lightboxContainer = { clear() {} };
    (component as any).templateContainer = {};
    component.tasks = [
      { id: 1, text: 'Task 1', start_date: '2026-01-05', duration: 1 },
      { id: 2, text: 'Task 2', start_date: '2026-01-06', duration: 1 },
    ];
    component.plugins = { undo: true };
    component.calendars = [{ id: 'test' }];
    try {
      component.ngAfterViewInit();
      expect(component.instance?.getTaskCount()).toBe(2);
      expect(component.instance?.getCalendar("test")).toBeTruthy();
      component.ngOnChanges({ plugins: new SimpleChange(null, component.plugins, false) });
      const messages = warnings.mock.calls.map(args => String(args[0])).filter(s => s.startsWith('[DHTMLX Gantt]'));
      expect(messages).toEqual([
        '[DHTMLX Gantt] "undo" is not available in the MIT edition. It needs DHTMLX Gantt PRO: https://docs.dhtmlx.com/gantt/guides/editions-comparison',
        '[DHTMLX Gantt] "calendars" is not available in the MIT edition. It needs DHTMLX Gantt PRO: https://docs.dhtmlx.com/gantt/guides/editions-comparison',
      ]);
      component.plugins = Object.assign(Object.create({ critical_path: true }), Object.fromEntries(PRO_PLUGINS.filter(key => key !== "critical_path").map(key => [key, true])));
      component.ngOnChanges({ plugins: new SimpleChange(null, component.plugins, false) });
      const warnedFeatures = warnings.mock.calls.map(args => String(args[0])).filter(s => s.startsWith('[DHTMLX Gantt]'));
      expect(warnedFeatures).toHaveLength(PRO_PLUGINS.length + 1);
      for (const key of PRO_PLUGINS) expect(warnedFeatures.filter(message => message.includes(`"${key}"`))).toHaveLength(1);

      const second = new DhxGanttComponent(zone as any, {} as any, {} as any, {} as any);
      const secondRoot = document.createElement('div');
      document.body.appendChild(secondRoot);
      (second as any).rootElementRef = { nativeElement: secondRoot };
      (second as any).lightboxContainer = { clear() {} };
      (second as any).templateContainer = {};
      second.plugins = component.plugins;
      second.calendars = component.calendars;
      try {
        second.ngAfterViewInit();
        expect(warnings.mock.calls.map(args => String(args[0])).filter(s => s.startsWith('[DHTMLX Gantt]'))).toHaveLength(PRO_PLUGINS.length + 1);
      } finally {
        second.ngOnDestroy();
        secondRoot.remove();
      }
      expect('getDefaultTaskFormSections' in entry).toBe(false);
      expect('GanttTaskFormService' in entry).toBe(false);
      const inputs = (DhxGanttComponent as any).ɵcmp.inputs;
      for (const name of ['resources', 'resourceAssignments', 'baselines', 'resourceFilter', 'markers', 'groupTasks']) {
        expect(inputs).not.toHaveProperty(name);
      }
    } finally {
      component.ngOnDestroy();
      root.remove();
      warnings.mockRestore();
    }
  });
});
