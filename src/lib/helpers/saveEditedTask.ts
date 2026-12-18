/**
 * Writes a task that a custom form edited In the "prompt" and
 * "adjust" conflict modes, the write runs through
 * `gantt.ext.autoScheduling.asUserEdit`, as a lightbox save does, so a
 * scheduling conflict opens the dialog. In the default "keep" mode, and
 * without auto scheduling, the task is written as before.
 */
export function saveEditedTask(gantt: any, id: string | number, write: () => void): void {
  const autoScheduling = gantt?.ext?.autoScheduling;
  const mode = gantt?._getAutoSchedulingConfig?.().resolve_constraint_conflicts;
  if (typeof autoScheduling?.asUserEdit === "function" && (mode === "prompt" || mode === "adjust")) {
    autoScheduling.asUserEdit(id, write);
  } else {
    write();
  }
}
