import type { GanttConfigOptions } from "dhtmlx-gantt";

export const tasks = [
  { id: 10, text: "Website relaunch", start_date: new Date(2027, 2, 1), duration: 12, open: true, progress: 0.6 },
  { id: 11, parent: 10, text: "Design", start_date: new Date(2027, 2, 1), duration: 3, open: true, progress: 1 },
  { id: 1, parent: 11, text: "Audit content", start_date: new Date(2027, 2, 1), duration: 2, progress: 1 },
  { id: 2, parent: 11, text: "Approve wireframes", start_date: new Date(2027, 2, 3), duration: 1, progress: 1 },
  { id: 12, parent: 10, text: "Build", start_date: new Date(2027, 2, 4), duration: 6, open: true, progress: 0.6 },
  { id: 3, parent: 12, text: "Build page templates", start_date: new Date(2027, 2, 4), duration: 2, progress: 1 },
  { id: 4, parent: 12, text: "Migrate content", start_date: new Date(2027, 2, 8), duration: 2, progress: 0.5 },
  { id: 5, parent: 12, text: "Connect analytics", start_date: new Date(2027, 2, 8), duration: 1, progress: 0.25 },
  { id: 13, parent: 10, text: "Release", start_date: new Date(2027, 2, 10), duration: 3, open: true },
  { id: 6, parent: 13, text: "Test the site", start_date: new Date(2027, 2, 10), duration: 2 },
  { id: 7, parent: 13, text: "Publish the site", start_date: new Date(2027, 2, 12), duration: 1 }
];

export const links = [
  { id: 1, source: 1, target: 2, type: "0" },
  { id: 2, source: 2, target: 3, type: "0" },
  { id: 3, source: 3, target: 4, type: "0" },
  { id: 4, source: 3, target: 5, type: "0" },
  { id: 5, source: 4, target: 6, type: "0" },
  { id: 6, source: 5, target: 6, type: "0" },
  { id: 7, source: 6, target: 7, type: "0" }
];

function weekend(date: Date) {
  return date.getDay() === 0 || date.getDay() === 6 ? "weekend" : "";
}

export const templates = {
  timeline_cell_class: (_task: unknown, date: Date) => weekend(date)
};

export function chartConfig(compact: boolean) {
  return {
    grid_width: compact ? 164 : 344,
    columns: [
      { name: "text", label: "Task", tree: true, width: compact ? 164 : 280 },
      ...(compact ? [] : [{ name: "duration", label: "Days", width: 64 }])
    ],
    scales: [
      { unit: "month", step: 1, format: compact ? "%M" : "%F %Y" },
      { unit: "day", step: 1, format: "%d", css: weekend }
    ],
    scale_height: 56,
    min_column_width: 36
  } satisfies Partial<GanttConfigOptions>;
}
