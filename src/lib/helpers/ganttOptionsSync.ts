import type { GanttStatic, GanttConfigOptions } from 'dhtmlx-gantt';
import { isEqual } from 'lodash-es';
import type { AngularGanttTemplates } from '../../types/angular-gantt-templates';
import {
  applyFullConfig,
  applyPartialConfig,
  syncLayoutProps,
} from './configHelpers';
import buildLayoutDescriptor from './ganttLayoutDescriptor';
import { updateLayoutCells } from './layoutSync';

export interface OptionsSyncValues {
  config: Partial<GanttConfigOptions> | null;
  templates: AngularGanttTemplates | null;
  plugins: Record<string, any> | null;
  locale: string | null;
  theme: string | null;
}

export interface OptionsSyncCallbacks {
  reinit?: () => void;
}

export class GanttOptionsSync {
  private appliedConfig: Partial<GanttConfigOptions> | null = null;
  private appliedLayout: any | null = null;
  private appliedTemplates: AngularGanttTemplates | null = null;
  private appliedPlugins: Record<string, any> | null = null;
  private appliedLocale: string | null = null;
  private appliedTheme: string | null = null;

  constructor(
    private readonly gantt: GanttStatic,
    private readonly callbacks: OptionsSyncCallbacks = {}
  ) {}

  applyInitial(opts: OptionsSyncValues): void {
    if (this.gantt.$destroyed) return;
    this.applyPluginsIfNeeded(opts.plugins);
    this.applyLocaleIfNeeded(opts.locale);
    this.applyThemeIfNeeded(opts.theme);
    this.applyConfigIfNeeded(opts.config);
    this.applyTemplatesIfNeeded(opts.templates);
  }

  applyUpdates(changes: Record<string, any>, opts: OptionsSyncValues): void {
    if (changes['locale']) this.applyLocaleIfNeeded(opts.locale);
    if (changes['theme']) this.applyThemeIfNeeded(opts.theme);
    if (changes['config']) this.applyConfigIfNeeded(opts.config);
    if (changes['templates']) this.applyTemplatesIfNeeded(opts.templates);
    if (changes['plugins']) this.applyPluginsIfNeeded(opts.plugins);
  }

  private applyLocaleIfNeeded(locale: string | null): void {
    if (!locale || locale === this.appliedLocale) return;
    this.gantt.i18n.setLocale(locale);
    this.appliedLocale = locale;
    this.gantt.render();
  }

  private applyThemeIfNeeded(theme: string | null): void {
    if (!theme || theme === this.appliedTheme) return;
    if (typeof (this.gantt as any).setSkin === 'function') {
      (this.gantt as any).setSkin(theme);
    }
    this.appliedTheme = theme;
    this.gantt.render();
  }

  private applyConfigIfNeeded(config: Partial<GanttConfigOptions> | null): void {
    if (!config || config === this.appliedConfig) return;

    const prevConfig = this.appliedConfig || {};

    if (!this.appliedConfig) {
      applyFullConfig(this.gantt, config, prevConfig);
      this.appliedConfig = config;
      this.appliedLayout = (config as any).layout;
      this.gantt.render();
      return;
    }

    const oldLayout = this.appliedLayout || (prevConfig as any).layout;
    const newLayout = (config as any).layout;
    const shapeOld = buildLayoutDescriptor(oldLayout);
    const shapeNew = buildLayoutDescriptor(newLayout);

    let layoutChanged = false;
    if (oldLayout || newLayout) {
      if (!isEqual(shapeOld, shapeNew)) {
        layoutChanged = true;
      }
    }

    if (layoutChanged) {
      applyFullConfig(this.gantt, config, prevConfig);
      this.appliedConfig = config;
      this.appliedLayout = newLayout;
      this.callbacks.reinit?.();
      return;
    }

    applyPartialConfig(this.gantt, config, prevConfig);

    if (this.appliedLayout) {
      const storedLayout = (this.gantt as any).config.layout;
      syncLayoutProps(storedLayout, newLayout, oldLayout);

      const storedRootCell = (this.gantt as any).$layout;
      updateLayoutCells(storedRootCell, newLayout, oldLayout);
    }

    this.appliedConfig = config;
    this.appliedLayout = newLayout;
    this.gantt.render();
  }

  private applyTemplatesIfNeeded(templates: AngularGanttTemplates | null): void {
    if (!templates || templates === this.appliedTemplates) return;
    Object.assign(this.gantt.templates, templates as Record<string, any>);
    this.appliedTemplates = templates;
    this.gantt.render();
  }

  private applyPluginsIfNeeded(plugins: Record<string, any> | null): void {
    if (!plugins || plugins === this.appliedPlugins) return;
    if (typeof (this.gantt as any).plugins === 'function') {
      (this.gantt as any).plugins(plugins);
    }
    this.appliedPlugins = plugins;
    if(this.gantt.$container){
      this.gantt.render();
    }
  }
}
