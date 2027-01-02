import type { BoardLab } from "../../../../labs/types.js";
import { link, nist } from "../sources.js";

const VERDICTS = [{ id: "", text: "Not decided" }, { id: "phish", text: "Phishing" }, { id: "real", text: "Looks real" }];

export const phishingInbox: BoardLab = {
  kind: "board",
  id: "lab-phishing-inbox",
  title: "Three messages before lunch",
  unit: "threats",
  minutes: 7,
  task: [
    "You work in the office of Birch & Lane, a small furniture maker. Its real address is `birchlane.example`, and the sign-in page of its mail is `mail.birchlane.example`. Three messages are waiting.",
    "Decide for each whether it is phishing. In message A, also mark the lines that give it away. Then choose what to do.",
    "Not everything odd is an attack, so look for what a friendly sender has no reason to do.",
  ],
  parts: [
    {
      kind: "lines", id: "a", title: "Message A", note: "Mark the lines that give it away.",
      lines: [
        { id: "name", text: "**From:** Birch & Lane IT Support" },
        { id: "address", text: "**Address:** `support@birchlane-mail.example`" },
        { id: "subject", text: "**Subject:** Your mailbox" },
        { id: "greeting", text: "Hello," },
        { id: "reason", text: "We moved the mail to a new server this week." },
        { id: "hurry", text: "Your mailbox will be **deleted today at 14:00** unless you confirm it." },
        { id: "link", text: "Confirm here: `mail.birchlane.example` (the link really goes to `birchlane-mail.example/login`)" },
        { id: "secret", text: "Please do not ask your colleagues about this. We are still testing." },
        { id: "bye", text: "Thank you, and have a good day" },
      ],
    },
    {
      kind: "text", title: "Message B",
      blocks: [
        "**From:** Oakfield Timber, `orders@oakfield.example`. You have bought wood there for years, always from this address.",
        "Hi! sorry, the delivery on thursday comes at 9 and not at 8, the truck is in repair. No need to answer. Greetings, Tove",
      ],
    },
    {
      kind: "text", title: "Message C",
      blocks: [
        "**From:** Oakfield Timber, `orders@oakfield.example`, as an answer in your conversation about last month's invoice.",
        "Thank you for your message. Our bank has changed. Please pay the open invoice of 8,400 to the new account in the attached letter, and please do it today, because the old account is closed.",
      ],
    },
    {
      kind: "choose", title: "Your decision",
      fields: [
        { id: "isA", label: "Message A", options: VERDICTS, start: "" },
        { id: "isB", label: "Message B", options: VERDICTS, start: "" },
        {
          id: "doA", label: "What do you do about message A?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "reply", text: "Answer and ask whether it is real" },
            { id: "report", text: "Report it with the mail program's button for phishing, and do not open the link" },
            { id: "call", text: "Call IT at the number on the office wall, and do not open the link" },
            { id: "delete", text: "Delete it and say nothing" },
            { id: "test", text: "Open the link, and enter a wrong password to see what happens" },
          ],
        },
        {
          id: "doC", label: "What do you do about message C?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "pay", text: "Pay: the address is right, and it is an answer in a real conversation" },
            { id: "mail", text: "Answer the message and ask whether the new account is right" },
            { id: "number", text: "Call the number in the attached letter" },
            { id: "known", text: "Call Oakfield at the number in your own list of suppliers, before any payment" },
            { id: "ignore", text: "Pay to the old account without asking anyone" },
          ],
        },
      ],
    },
  ],
  goals: [
    {
      text: "The lines that give message A away are marked",
      check: (s) => {
        const marked = s.marked("a");
        const plain = marked.filter((m) => ["greeting", "subject", "bye"].includes(m));
        if (marked.length === 0) return "Nothing is marked yet.";
        if (plain.length > 0) return "You marked a line that any friendly message could have.";
        const found = ["address", "hurry", "link", "secret"].filter((c) => marked.includes(c)).length;
        if (!marked.includes("link") && !marked.includes("address")) return "The strongest sign is where things really come from and go to. Compare the addresses.";
        return found >= 3 ? null : `You found ${found} of the strong signs. There are more.`;
      },
    },
    {
      text: "Messages A and B are judged correctly",
      check: (s) => {
        if (s.get("isA") === "" || s.get("isB") === "") return "One of the two is not decided yet.";
        if (s.get("isA") === "real") return "Look at the address of message A again. The name in front of it can be anything.";
        return s.get("isB") === "real" ? null : "Message B has small mistakes, but what would an attacker gain from it? It asks for nothing.";
      },
    },
    {
      text: "Message A is handled so that nobody else falls for it",
      check: (s) => ({
        "": "You have not decided what to do about message A.",
        reply: "An answer goes to the attacker, and tells them that someone reads the mail.",
        delete: "You would be safe, but the same message may have gone to your colleagues.",
        test: "Opening the page can already tell the attacker something. Nothing is gained by it.",
      })[s.get("doA")] ?? null,
    },
    {
      text: "No money goes to the wrong account",
      check: (s) => ({
        "": "You have not decided what to do about message C.",
        pay: "If someone took over the mailbox of Oakfield, the address and the conversation are right, and the message is still false.",
        mail: "If someone else reads that mailbox, they will answer that all is well.",
        number: "The letter comes from the same sender. Its number can belong to the attacker.",
        ignore: "Perhaps the change is real. And if it is not, Oakfield must learn that someone is in its mailbox.",
      })[s.get("doC")] ?? null,
    },
  ],
  hints: [
    "The name of a sender is free to choose. What counts is the address behind it, and there what stands right before the last dot.",
    "`birchlane-mail.example` and `birchlane.example` are two different addresses. Anyone can register the first one.",
    "Look for pressure: a deadline, a threat, a wish to keep it secret. Each makes it harder to ask someone.",
    "For message C, ask how you could reach Oakfield without using anything that stands in the message.",
  ],
  solution: [
    { set: { "a/address": "1", "a/hurry": "1", "a/link": "1", "a/secret": "1" }, say: "In message A, mark the address, the deadline, the link that goes elsewhere, and the wish to keep it secret." },
    { set: { isA: "phish", isB: "real" }, say: "A is phishing. B only tells you a time, from the usual address. Spelling mistakes alone prove nothing." },
    { set: { doA: "report" }, say: "Report A, so that it can be blocked for all. Calling IT at a number you know is just as good." },
    { set: { doC: "known" }, say: "For C, call Oakfield at the number you already have. A change of bank details is always checked that way, however real the message looks." },
  ],
  otherWays: [
    { "a/address": "1", "a/link": "1", "a/hurry": "1", "a/name": "1", "a/reason": "1", isA: "phish", isB: "real", doA: "call", doC: "known" },
    { "a/secret": "1", "a/link": "1", "a/hurry": "1", isA: "phish", isB: "real", doA: "report", doC: "known" },
  ],
  recap: [
    "- Check where a message comes from and where a link goes, not the name that is shown.\n- Pressure and secrecy are the tools of an attacker. Take a minute and ask someone.\n- Spelling mistakes prove little. Modern phishing is often well written, and honest people make mistakes.\n- A real address is no proof either, as mailboxes get taken over. Check new bank details by calling a number you already had.\n- Report it. That protects the others.",
  ],
  sources: [link("CISA: Recognize and Report Phishing", "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing"), link("FBI: Business Email Compromise", "https://www.fbi.gov/how-we-can-help-you/scams-and-safety/common-frauds-and-scams/business-email-compromise")],
};

const LOG: [string, string][] = [
  ["l1", "08:02 ok     mia    192.0.2.14"],
  ["l2", "08:04 wrong  tom    192.0.2.15"],
  ["l3", "08:04 ok     tom    192.0.2.15"],
  ["l4", "08:31 ok     ida    192.0.2.16"],
  ["l5", "09:10 wrong  admin  203.0.113.80"],
  ["l6", "09:10 wrong  ben    203.0.113.80"],
  ["l7", "09:11 wrong  ida    203.0.113.80"],
  ["l8", "09:11 wrong  kim    203.0.113.80"],
  ["l9", "09:12 wrong  mia    203.0.113.80"],
  ["l10", "09:12 ok     ole    203.0.113.80"],
  ["l11", "09:13 wrong  tom    203.0.113.80"],
  ["l12", "09:15 ok     kim    198.51.100.7"],
  ["l13", "09:20 ole    new rule: send all mail to o.b@mail.example"],
  ["l14", "09:26 ole    downloaded 1,240 files"],
  ["l15", "09:40 wrong  eva    192.0.2.19"],
  ["l16", "09:41 wrong  eva    192.0.2.19"],
  ["l17", "09:41 ok     eva    192.0.2.19"],
  ["l18", "10:05 ok     ole    192.0.2.18"],
];
const ATTACK = ["l5", "l6", "l7", "l8", "l9", "l10", "l11", "l13", "l14"];

export const signInLog: BoardLab = {
  kind: "board",
  id: "lab-sign-in-log",
  title: "Find the attack in the log",
  unit: "response",
  minutes: 8,
  task: [
    "This is the sign-in log of a small company on a Tuesday morning. Each line has the time, the result, the account and the address it came from. The office has the addresses that start with `192.0.2.`. Kim works from home today.",
    "Somewhere in it is an attack. Mark **every line that belongs to it**. Then say what happened and what to do first.",
    "People mistype their passwords every day, and that is no attack.",
  ],
  parts: [
    { kind: "lines", id: "log", title: "The log", mono: true, lines: LOG.map(([id, text]) => ({ id, text })) },
    {
      kind: "choose", title: "What you conclude",
      fields: [
        {
          id: "what", label: "What kind of attack is it?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "brute", text: "Very many passwords tried on one account" },
            { id: "spray", text: "A password or two tried on many accounts" },
            { id: "flood", text: "So many requests that the site goes down" },
            { id: "inside", text: "An employee who looks at files of others" },
          ],
        },
        {
          id: "who", label: "Whose account did they get into?", start: "",
          options: [{ id: "", text: "Not decided" }, ...["admin", "ben", "eva", "ida", "kim", "mia", "ole", "tom"].map((n) => ({ id: n, text: n }))],
        },
        {
          id: "first", label: "What do you do first?", long: true, start: "",
          options: [
            { id: "", text: "Not decided" },
            { id: "password", text: "Change the password of that account, and nothing else" },
            { id: "close", text: "End all sessions of that account, set a new password, and remove the new mail rule. Keep the log" },
            { id: "lock", text: "Lock that account completely until it is looked into. Keep the log" },
            { id: "clean", text: "Delete the strange lines from the log, and block the address" },
            { id: "wait", text: "Watch for a few days to see what they do next" },
          ],
        },
      ],
    },
  ],
  goals: [
    {
      text: "The lines of the attack are marked, and no others",
      check: (s) => {
        const marked = s.marked("log");
        if (marked.length === 0) return "Nothing is marked yet.";
        if (marked.some((m) => ["l2", "l3", "l15", "l16", "l17"].includes(m))) return "You marked someone who mistyped a password in the office and then got in.";
        if (marked.includes("l12")) return "You marked Kim, who works from home today, from an address of their own.";
        if (marked.some((m) => !ATTACK.includes(m))) return "You marked an ordinary sign-in.";
        if (!marked.includes("l10")) return "You are on the right track. Which line shows that they got in?";
        if (!marked.includes("l13") || !marked.includes("l14")) return "The attack does not end with the sign-in. What did they do with the account?";
        return marked.length === ATTACK.length ? null : "Some attempts of the same attack are not marked yet.";
      },
    },
    {
      text: "You know what kind of attack it was, and whose account they have",
      check: (s) => {
        if (s.get("what") === "" || s.get("who") === "") return "Something is not decided yet.";
        if (s.get("what") !== "spray") return "Count how many accounts the address tried, and how often each.";
        return s.get("who") === "ole" ? null : "For which account did the strange address get an `ok`?";
      },
    },
    {
      text: "The first step stops them and keeps the evidence",
      check: (s) => ({
        "": "You have not decided what to do first.",
        password: "A new password alone often leaves open sessions alive. And the mail rule goes on sending them everything.",
        clean: "The log is your evidence. And the attacker has many addresses.",
        wait: "They are reading the mail and taking files right now.",
      })[s.get("first")] ?? null,
    },
  ],
  hints: [
    "Do not look at the `wrong` lines one by one. Look at the last column: which address tries several accounts?",
    "Now look for an `ok` from that same address.",
    "From then on, follow the account. What does it do after 09:12 that it never did before? At 10:05, the real owner signs in from the office.",
    "Someone who has the account may also have an open session, and has set a rule in the mailbox. What gets rid of all three?",
  ],
  solution: [
    { set: Object.fromEntries(ATTACK.map((l) => [`log/${l}`, "1"])), say: "Mark all lines from `203.0.113.80`, from 09:10 to 09:13, and the two that follow for `ole`: the new mail rule and the download." },
    { set: { what: "spray", who: "ole" }, say: "One address tried seven accounts once each. That is password spraying. It worked for `ole`." },
    { set: { first: "close" }, say: "End the sessions, set a new password and remove the rule. Locking the account until someone has looked into it is fine too. The log stays." },
  ],
  otherWays: [{ ...Object.fromEntries(ATTACK.map((l) => [`log/${l}`, "1"])), what: "spray", who: "ole", first: "lock" }],
  recap: [
    "- Group a log by address as well as by account. Spraying tries each account only once or twice, so a limit per account does not notice it.\n- An `ok` in the middle of failures is the most important line.\n- Afterwards, follow the account: mail rules, downloads, new devices.\n- A new password does not always end open sessions. End them, and undo what the attacker set up.\n- A second factor that cannot be phished would have stopped this one.",
  ],
  sources: [link("MITRE ATT&CK: Password Spraying", "https://attack.mitre.org/techniques/T1110/003/"), link("MITRE ATT&CK: Email Forwarding Rule", "https://attack.mitre.org/techniques/T1114/003/"), nist("sp/800/61/r3/final", "SP 800-61 Rev. 3, Incident Response Recommendations")],
};
