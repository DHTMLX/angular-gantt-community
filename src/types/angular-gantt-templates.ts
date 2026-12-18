import type { GanttTemplates } from 'dhtmlx-gantt';
import type { AngularTemplateRenderable } from './template-components';

type ExtendTemplateReturn<T> = T extends (...args: infer TArgs) => infer TReturn
  ? (...args: TArgs) => TReturn | AngularTemplateRenderable
  : T;

export type AngularGanttTemplates = Partial<{
  [TKey in keyof GanttTemplates]: ExtendTemplateReturn<GanttTemplates[TKey]>;
}>;

export type {GanttStatic} from 'dhtmlx-gantt';