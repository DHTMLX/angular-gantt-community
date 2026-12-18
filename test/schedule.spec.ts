import { expect, it } from "vitest";
import { chartConfig, links, tasks, templates } from "../demo/schedule";

it("connects the build branches before release", () => {
  const byId = new Map(tasks.map(task => [task.id, task]));
  expect(links.filter(link => link.target === 6).map(link => link.source)).toEqual([4, 5]);
  for (const link of links) {
    expect(link.type).toBe("0");
    const source = byId.get(link.source)!;
    const finish = new Date(source.start_date);
    finish.setDate(finish.getDate() + source.duration);
    expect(finish.getTime()).toBeLessThanOrEqual(byId.get(link.target)!.start_date.getTime());
    expect(byId.get(source.parent!)?.parent).toBe(10);
  }
});

it("shades local weekends on both the day scale and the timeline", () => {
  const [month, day] = chartConfig(false).scales;
  expect(templates).not.toHaveProperty("scale_cell_class");
  expect(month.css).toBeUndefined();
  for (const date of [5, 6, 7, 8]) {
    const value = new Date(2027, 2, date);
    const expected = date === 6 || date === 7 ? "weekend" : "";
    expect(day.css!(value)).toBe(expected);
    expect(templates.timeline_cell_class({}, value)).toBe(expected);
  }
  expect(chartConfig(true).columns).toHaveLength(1);
  expect(chartConfig(false).columns[1].name).toBe("duration");
});
