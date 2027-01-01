import type { CourseInfo } from "./types.js";

/** Every course in the app. Only this list loads with the page: `load` fetches a course when someone opens it. */
export const COURSES: CourseInfo[] = [
  {
    id: "cyber-security",
    title: "Cyber Security",
    summary: "How attacks work, how to spot them and how to build systems that hold up. It starts from the basics and needs only a little coding.",
    levels: "Beginner to advanced",
    units: 10,
    items: 63,
    questions: 262,
    load: () => import("./cyber-security/index.js").then((m) => m.cyberSecurity),
  },
];
