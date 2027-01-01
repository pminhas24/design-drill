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
  {
    id: "system-design",
    title: "System Design",
    summary: "How websites and apps are built so that they stay fast and keep working as they grow. It starts from zero and ends with designing whole systems.",
    levels: "Beginner to advanced",
    units: 10,
    items: 64,
    questions: 270,
    load: () => import("./system-design/index.js").then((m) => m.systemDesign),
  },
  {
    id: "linux",
    title: "Linux and the Command Line",
    summary: "How to work on a Linux computer by typing, from the first command to repairing a server. It starts from zero and ends with a broken server that you repair.",
    levels: "Beginner to advanced",
    units: 10,
    items: 62,
    questions: 265,
    load: () => import("./linux/index.js").then((m) => m.linux),
  },
];
