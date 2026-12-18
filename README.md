# DHTMLX Gantt for Angular (Community Edition)

[@dhtmlx/angular-gantt-community on npm](https://www.npmjs.com/package/@dhtmlx/angular-gantt-community) · [Source code](https://github.com/DHTMLX/angular-gantt-community) · [Angular guide](https://docs.dhtmlx.com/gantt/integrations/angular/) · [Community forum](https://forum.dhtmlx.com/c/gantt)

Use the Angular component to show a project schedule with a task grid and a timeline. Users can drag tasks, resize bars, edit progress and draw dependencies between tasks.

## Quick start

Use an Angular CLI browser app with matching `@angular/core` and `@angular/common` versions from 19 through 21 and an Angular-compatible RxJS version (the wrapper requires RxJS 6 or later).

```sh
npm install @dhtmlx/angular-gantt-community
```

Add the stylesheet at the top of the global `src/styles.css`.

```css
@import "@dhtmlx/angular-gantt-community/angular-gantt.css";
```

For an app with `<app-root></app-root>` in `src/index.html`, replace `src/main.ts` with this standalone example.

```ts
import { Component } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { DhxGanttComponent } from "@dhtmlx/angular-gantt-community";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [DhxGanttComponent],
  template: '<dhx-gantt style="display:block;height:480px" [tasks]="tasks" [links]="links"></dhx-gantt>'
})
class App {
  tasks = [
    { id: 1, text: "Draft", start_date: new Date(2026, 0, 5), duration: 3 },
    { id: 2, text: "Review", start_date: new Date(2026, 0, 8), duration: 2 }
  ];
  links = [{ id: 1, source: 1, target: 2, type: "0" }];
}

bootstrapApplication(App);
```

Run `npm start`. Keep the chart host set to `display: block` so the browser applies its height.

The wrapper installs the matching version of the [DHTMLX Gantt core](https://github.com/DHTMLX/gantt) as a dependency. The wrapper stylesheet imports the core styles. Load it once. If the chart is blank, check that its container has a height.

You should see two tasks connected by a finish-to-start link in January 2026. Drag the first bar to change its start date. This example keeps edits in memory, so reloading the page restores the original dates.

## Community vs PRO

Community supports manual scheduling, including milestones, summary tasks and task links. A link shows a dependency. Moving the first task does not automatically reschedule its successor.

Automatic scheduling, critical path, resource management, baselines, timeline markers and undo/redo require PRO. The [Gantt API reference](https://docs.dhtmlx.com/gantt/api/api-overview/) covers both editions. Check the [edition comparison](https://docs.dhtmlx.com/gantt/guides/editions-comparison/) before using a feature from a sample.

## Build from source

Use Node.js 22.12 or later in the 22.x series and npm. Run these commands to build the wrapper and launch the demo.

```sh
git clone https://github.com/DHTMLX/angular-gantt-community.git
cd angular-gantt-community
npm install
npm run build
npm start
```

Open the local URL printed by Vite. To check the production demo build, run `npm run build:demo`. See [Contributing](https://github.com/DHTMLX/angular-gantt-community/blob/master/CONTRIBUTING.md) for the test commands and [open an issue](https://github.com/DHTMLX/angular-gantt-community/issues) to report a bug.

## License

The [MIT License](https://github.com/DHTMLX/angular-gantt-community/blob/master/LICENSE.md) permits commercial use and modification. Include the copyright and permission notices when distributing copies or substantial portions of the software.
