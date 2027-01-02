import type { BoardLab } from "../../../../labs/types.js";
import { link, nist } from "../sources.js";

const RULES: [string, string, string][] = [
  ["isolate", "restore", "Files restored now would be encrypted again. The infected computers are still connected."],
  ["isolate", "save", "While you copy logs, more computers are being encrypted. Stop the spread first."],
  ["save", "rebuild", "Once the computers are wiped, nobody can find out how the attackers got in."],
  ["find", "restore", "You do not yet know how they got in, so they can simply come back."],
  ["find", "reopen", "The way in may still be open."],
  ["rebuild", "restore", "You would copy clean files to computers that the attackers still control."],
  ["restore", "reopen", "There is nothing to open for customers yet."],
];

export const ransomwareMorning: BoardLab = {
  kind: "board",
  id: "lab-ransomware-morning",
  title: "Ransomware, Monday 7:40",
  unit: "response",
  minutes: 8,
  task: [
    "Blue Harbor Freight has 60 computers. On Monday morning, 9 of them show a demand for money, and the names of files on the shared drive change while you watch. There is a backup from Sunday night, on a server in the same network.",
    "Put the steps into a good order, and decide about three questions. Several orders are right. The list below shows what goes wrong with yours.",
  ],
  parts: [
    {
      kind: "order", id: "steps", title: "Your plan", note: "The first one is done first. Use the arrows.",
      items: [
        { id: "restore", text: "Restore the files from the backup" },
        { id: "reopen", text: "Open the systems for customers again, and watch them closely" },
        { id: "find", text: "Find out how they got in, and close that way" },
        { id: "call", text: "Call the people on the emergency plan: management, outside help, insurance" },
        { id: "save", text: "Save logs and a copy of an infected computer's memory and disk" },
        { id: "rebuild", text: "Set up the infected computers from scratch" },
        { id: "isolate", text: "Cut the infected computers and the shared drive off from the network" },
      ],
    },
    {
      kind: "choose", title: "Three decisions",
      fields: [
        {
          id: "off", label: "How do you stop the infected computers?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "pull", text: "Unplug the network cable and switch off Wi-Fi, and leave them running" },
            { id: "power", text: "Switch them all off at once, although the network can be cut" },
            { id: "scan", text: "Leave them connected, and start a virus scan" },
          ],
        },
        {
          id: "backup", label: "What about the backup server?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "leave", text: "Leave it alone, as it has worked so far" },
            { id: "cut", text: "Disconnect it right away, and check the backup before using it" },
            { id: "use", text: "Start to restore from it immediately" },
          ],
        },
        {
          id: "pay", label: "The demand says: pay within 24 hours.", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "now", text: "Pay at once, as it is cheaper than a day without work" },
            { id: "report", text: "Do not pay in a hurry. Report it to the police, and go on with the plan" },
            { id: "chat", text: "Write to the attackers yourself and ask for more time" },
          ],
        },
      ],
    },
  ],
  preview: {
    title: "What goes wrong with this plan",
    run: (s) => {
      const wrong = RULES.filter(([a, b]) => !s.before("steps", a, b)).map(([, , why]) => ({ text: why, good: false }));
      const late = s.get("steps").split(",").indexOf("call") > 2 ? [{ text: "The people who can decide and help learn about it late.", good: false }] : [];
      const all = [...wrong, ...late];
      return all.length > 0 ? all : [{ text: "Each step builds on the one before.", good: true }];
    },
  },
  goals: [
    { text: "The spread is stopped first", check: (s) => (s.get("steps").split(",").indexOf("isolate") <= 1 ? null : "Files are being encrypted while you do other things.") },
    { text: "The plan holds together", check: (s) => RULES.find(([a, b]) => !s.before("steps", a, b))?.[2] ?? (s.get("steps").split(",").indexOf("call") <= 2 ? null : "Call the people on the plan sooner. They decide, and some can help right away.") },
    { text: "Traces and backup are kept safe", check: (s) => (s.get("off") === "" || s.get("backup") === "" ? "Something is not decided yet." : s.get("off") === "power" ? "Without power, the memory is lost. It may hold traces, and sometimes even keys." : s.get("off") === "scan" ? "While the scan runs, the files go on being encrypted." : s.get("backup") === "cut" ? null : s.get("backup") === "leave" ? "Attackers look for backups on purpose, and this one is in the same network." : "Restoring now connects the clean copy to the infected network.") },
    { text: "The money question is not settled in panic", check: (s) => (s.get("pay") === "report" ? null : s.get("pay") === "" ? "You have not decided about the demand." : s.get("pay") === "now" ? "Payment does not guarantee that the files come back, and the attackers are still inside." : "Talking to attackers is a matter for experts and management. Your message also tells them how you stand.") },
  ],
  hints: [
    "Three things, in this order: stop it, understand it, come back. Sort the steps into these three first.",
    "Calling people takes two minutes, and can come right before or right after cutting the network.",
    "Wiping a computer destroys its traces. So what has to happen before it?",
    "Restoring makes sense only on clean computers, and only when the way in is closed.",
  ],
  solution: [
    { set: { steps: "isolate,call,save,find,rebuild,restore,reopen" }, say: "Cut off the infected computers, then call for help. Both within minutes." },
    { set: {}, say: "Save the traces, then find the way in and close it." },
    { set: {}, say: "Set the computers up from scratch, restore the files, and open again while watching closely." },
    { set: { off: "pull", backup: "cut", pay: "report" }, say: "Cut the network and leave the computers on. Disconnect the backup server too, and check the backup first. Report the crime, and do not pay in a hurry." },
  ],
  otherWays: [
    { steps: "call,isolate,save,find,rebuild,restore,reopen", off: "pull", backup: "cut", pay: "report" },
    { steps: "isolate,call,save,rebuild,find,restore,reopen", off: "pull", backup: "cut", pay: "report" },
    { steps: "isolate,save,call,find,rebuild,restore,reopen", off: "pull", backup: "cut", pay: "report" },
  ],
  recap: [
    "- Stop the spread, keep the traces, close the way in, and only then come back.\n- Cut the network rather than the power. Switch off only if you cannot disconnect in another way.\n- A backup in the same network is in danger too. Keep one copy that cannot be reached or changed from there.\n- Paying is no guarantee, and the FBI advises against it.\n- A plan with phone numbers, on paper, saves the first hour.",
  ],
  sources: [link("CISA: #StopRansomware Guide", "https://www.cisa.gov/stopransomware/ransomware-guide"), link("FBI: Ransomware", "https://www.fbi.gov/how-we-can-help-you/scams-and-safety/common-frauds-and-scams/ransomware"), nist("sp/800/61/r3/final", "SP 800-61 Rev. 3, Incident Response Recommendations")],
};
