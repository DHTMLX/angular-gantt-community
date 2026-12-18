import type { Type } from '@angular/core';

export const ANGULAR_TEMPLATE_COMPONENT_MARKER = '__dhxAngularTemplateComponent';

export interface AngularTemplateComponent<TInputs = Record<string, unknown>> {
  [ANGULAR_TEMPLATE_COMPONENT_MARKER]: true;
  component: Type<any>;
  inputs?: TInputs;
}

export type AngularTemplateRenderable = AngularTemplateComponent<Record<string, unknown>>;

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isAngularTemplateRenderable(value: unknown): value is AngularTemplateRenderable {
  if (!isObjectRecord(value)) return false;

  const marker = value[ANGULAR_TEMPLATE_COMPONENT_MARKER];
  const component = value['component'];

  return marker === true && typeof component === 'function';
}

export function templateComponent<TInputs = Record<string, unknown>>(
  component: Type<any>,
  inputs?: TInputs
): AngularTemplateComponent<TInputs> {
  return {
    [ANGULAR_TEMPLATE_COMPONENT_MARKER]: true,
    component,
    inputs,
  };
}
