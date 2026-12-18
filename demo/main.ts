import "zone.js";
import "@angular/compiler";
import { Component, OnDestroy } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { DhxGanttComponent } from "../dist/fesm2022/dhtmlx-angular-gantt-community.mjs";
import "../angular-gantt.css";
import { chartConfig, tasks, links, templates } from "./schedule";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [DhxGanttComponent],
  template: '<dhx-gantt [tasks]="tasks" [links]="links" [config]="config" [templates]="templates"></dhx-gantt>'
})
class App implements OnDestroy {
  tasks = tasks;
  links = links;
  templates = templates;
  private phone = window.matchMedia("(max-width: 640px)");
  config = chartConfig(this.phone.matches);
  private resize = () => { this.config = chartConfig(this.phone.matches); };

  constructor() {
    this.phone.addEventListener("change", this.resize);
  }

  ngOnDestroy() {
    this.phone.removeEventListener("change", this.resize);
  }
}

bootstrapApplication(App);
