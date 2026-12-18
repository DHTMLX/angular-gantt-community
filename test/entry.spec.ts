import "@angular/compiler";
import { expect, it } from "vitest";
import * as core from "dhtmlx-gantt";
import * as api from "../src/public-api.mit";

it("uses the MIT core and only task and link buckets", () => {
  expect(api.Gantt).toBe(core.Gantt);
  expect(typeof api.Gantt.getGanttInstance).toBe("function");
  expect(core).not.toHaveProperty("getDefaultTaskFormSections");
  expect(api.getEntityBucket("resource")).toBeUndefined();
  expect(api.getEntityBucket("task")).toBe("tasks");
  expect(api.getEntityBucket("link")).toBe("links");
});
