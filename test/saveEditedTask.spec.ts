import { describe, expect, it } from "vitest";
import { saveEditedTask } from "../src/lib/helpers/saveEditedTask";

/** A stand-in for gantt: auto scheduling in the given conflict mode, and a spy for asUserEdit. */
function stubGantt(mode: string | undefined, withApi = true) {
  const calls: Array<string | number> = [];
  const gantt = {
    _getAutoSchedulingConfig: () => (mode === undefined ? {} : { resolve_constraint_conflicts: mode }),
    ext: withApi
      ? { autoScheduling: { asUserEdit: (id: string | number, write: () => void) => { calls.push(id); write(); return {}; } } }
      : {}
  };
  return { gantt, calls };
}

describe("saveEditedTask ", () => {
  it("runs the write as a user edit in the prompt and adjust modes", () => {
    for (const mode of ["prompt", "adjust"]) {
      const { gantt, calls } = stubGantt(mode);
      let written = 0;
      saveEditedTask(gantt, 7, () => { written++; });
      expect(calls).toEqual([7]);
      expect(written).toBe(1);
    }
  });

  it("writes as before in the keep mode and without auto scheduling", () => {
    for (const [mode, withApi] of [["keep", true], [undefined, true], ["prompt", false]] as const) {
      const { gantt, calls } = stubGantt(mode, withApi);
      let written = 0;
      saveEditedTask(gantt, 7, () => { written++; });
      expect(calls).toEqual([]);
      expect(written).toBe(1);
    }
  });
});
