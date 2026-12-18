export default {
  resolve: {
    alias: [{ find: /^dhtmlx-gantt$/, replacement: "dhtmlx-gantt/codebase/dhtmlxgantt.es.js" }]
  },
  test: {
    environment: "jsdom",
    testTimeout: 30000
  }
};
