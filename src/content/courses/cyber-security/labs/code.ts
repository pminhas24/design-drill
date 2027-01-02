import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { cheat, link, top10 } from "../sources.js";

const query = (s: BoardState) => s.get("query");
/** Whether someone's text can become part of the command to the database. */
const mixes = (s: BoardState) => query(s) === "glue" || query(s) === "strip";

export const unsafeSearch: BoardLab = {
  kind: "board",
  id: "lab-unsafe-search",
  title: "Make the search page safe",
  unit: "web",
  minutes: 8,
  task: [
    "A small library lets people search its books. The page works, but a review found that it is not safe: what someone types into the search box can change the command to the database, and it can run as code in other people's browsers.",
    "Choose how each part of the program is written. Below, you see at once what your version does with four searches. Repair it so that **real** searches still work, also the one for `O'Neil`.",
  ],
  parts: [
    {
      kind: "choose", title: "The program",
      fields: [
        {
          id: "query", label: "1. Asking the database", long: true, start: "glue",
          options: [
            { id: "glue", text: "`\"SELECT title FROM books WHERE author = '\" + name + \"'\"`" },
            { id: "strip", text: "The same, after removing the words SELECT, DROP and OR from `name`" },
            { id: "refuse", text: "The same, after refusing every search that has a sign other than letters and spaces" },
            { id: "param", text: "`\"SELECT title FROM books WHERE author = ?\"`, with `name` handed over separately" },
            { id: "orm", text: "`Book.where({ author: name })` from a database library, which hands values over separately" },
          ],
        },
        {
          id: "output", label: "2. Showing \"You searched for …\" on the page", long: true, start: "raw",
          options: [
            { id: "raw", text: "Put `name` into the page as HTML, just as it came" },
            { id: "script", text: "Remove the word `<script>`, then put it into the page as HTML" },
            { id: "text", text: "Put it in as text, so that the browser shows signs such as `<` and never runs them" },
          ],
        },
        {
          id: "error", label: "3. When something goes wrong", long: true, start: "full",
          options: [
            { id: "full", text: "Show the whole error of the database, which helps the developers" },
            { id: "short", text: "Show \"Something went wrong\" with a number, and write the details into the log" },
            { id: "silent", text: "Show nothing and write down nothing" },
          ],
        },
        {
          id: "rights", label: "4. What the program may do in the database", long: true, start: "all",
          options: [
            { id: "all", text: "Everything, with the administrator's account" },
            { id: "read", text: "Only read the table of books, with an account of its own" },
            { id: "write", text: "Read and change all tables, with an account of its own" },
          ],
        },
      ],
    },
  ],
  preview: {
    title: "What your version does",
    run: (s) => [
      query(s) === "refuse" ? { text: "Search for **O'Neil**: refused, although this author exists.", good: false } : mixes(s) ? { text: "Search for **O'Neil**: an error. The `'` ends the text too early.", good: false } : { text: "Search for **O'Neil**: two books.", good: true },
      mixes(s) ? { text: "A search made to **change the command**: lists every row, including those nobody should see.", good: false } : { text: "A search made to **change the command**: no books. It is only an odd name.", good: true },
      s.get("output") === "text" ? { text: "A search with **HTML in it**: the page shows the signs as they are.", good: true } : { text: `A search with **HTML in it**: the browser runs it${s.get("output") === "script" ? ", as there are many ways to run code without that word" : ""}.`, good: false },
      s.get("error") === "full" ? { text: "An **error**: the visitor sees names of tables and the version of the database.", good: false } : s.get("error") === "silent" ? { text: "An **error**: nobody ever learns about it.", good: false } : { text: "An **error**: the visitor sees a number, and the developers find the details in the log.", good: true },
      s.get("rights") === "read" ? { text: "If a **mistake is found next year**: only the list of books can be read.", good: true } : { text: "If a **mistake is found next year**: the attacker can change or delete data.", good: false },
    ],
  },
  goals: [
    { text: "Nobody can change the command to the database", check: (s) => (mixes(s) ? "Text from outside still becomes part of the command. Lists of forbidden words always miss something." : null) },
    { text: "Every author can be found, also O'Neil", check: (s) => (["param", "orm"].includes(query(s)) ? null : "The search for O'Neil does not work.") },
    { text: "What people type never runs in a browser", check: (s) => (s.get("output") === "text" ? null : "Text from outside is still put into the page as HTML.") },
    {
      text: "A mistake gives little away and does little harm",
      check: (s) => (s.get("error") === "full" ? "The error still tells visitors how the program is built." : s.get("error") === "silent" ? "Without a log, nobody can repair the error, or notice an attack." : s.get("rights") === "read" ? null : "The program can do more in the database than a search needs."),
    },
  ],
  hints: [
    "Both faults are the same mistake: text from outside is mixed into something that gets carried out. Look for the versions that keep the two apart.",
    "Removing words from the text is not safe. It also harms honest searches.",
    "With a `?` in its place, the database gets the command first and the name afterwards. The name can then never be a command.",
    "What does a search need? It reads one table. It needs no other right.",
  ],
  solution: [
    { set: { query: "param" }, say: "Hand the name over separately, with `?`. The library that does the same for you is as good." },
    { set: { output: "text" }, say: "Put the name into the page as text. Most frameworks do so unless you tell them not to." },
    { set: { error: "short" }, say: "Show a short message with a number, and keep the details in the log." },
    { set: { rights: "read" }, say: "Give the program an account that can only read the books. If another mistake is found, it does less harm." },
  ],
  otherWays: [{ query: "orm", output: "text", error: "short", rights: "read" }],
  recap: [
    "- Keep commands and data apart: parameters for the database, text and not HTML for the page.\n- Forbidden words are no protection. They miss some attacks, and they refuse honest people such as O'Neil.\n- Checking input is still useful, as a second layer, for what it *should* look like, such as a date.\n- Small rights and quiet errors limit the harm of the mistake you have not found yet.",
  ],
  sources: [top10("A05", "Injection"), cheat("SQL_Injection_Prevention"), cheat("Cross_Site_Scripting_Prevention"), cheat("Error_Handling")],
};

const BEFORE: [string, string, string][] = [
  ["revoke", "clean", "The key still works. Hiding it comes second, as copies of public code are made within minutes."],
  ["revoke", "scan", "First stop the harm, and then prevent the next one."],
  ["newkey", "switch", "The app cannot use a new key before there is one."],
];

export const leakedKey: BoardLab = {
  kind: "board",
  id: "lab-leaked-key",
  title: "A key in public code",
  unit: "coding",
  minutes: 7,
  task: [
    "At 9:15, a colleague notices that the key to your company's file storage has been in a **public** code repository since yesterday. Whoever has the key can read and delete the files of all customers.",
    "Put the steps into a good order, and choose how the new key is kept. More than one order is right. The app may be down for a few minutes if that protects the customers.",
  ],
  parts: [
    {
      kind: "order", id: "steps", title: "Your steps", note: "The first one is done first. Use the arrows.",
      items: [
        { id: "clean", text: "Remove the key from the code and its history" },
        { id: "scan", text: "Switch on a check that refuses keys in new code" },
        { id: "switch", text: "Give the app the new key" },
        { id: "log", text: "Look in the storage's log for what was done with the old key" },
        { id: "newkey", text: "Make a new key" },
        { id: "revoke", text: "Make the old key invalid" },
      ],
    },
    {
      kind: "choose", title: "The new key",
      fields: [
        {
          id: "where", label: "Where is it kept?", long: true, start: "code",
          options: [
            { id: "code", text: "In the code, but the repository becomes private" },
            { id: "base", text: "In the code, written in Base64" },
            { id: "store", text: "In a secret store, which hands it to the app when it starts" },
            { id: "env", text: "In the settings of the hosting service, outside the code, readable only for the people who run the app" },
            { id: "chat", text: "In the team's chat, so that everyone finds it" },
          ],
        },
        {
          id: "rights", label: "What may it do?", long: true, start: "all",
          options: [
            { id: "all", text: "Everything, like the old one" },
            { id: "needed", text: "Read and add files in the one folder that the app uses" },
            { id: "read", text: "Only read, although the app also has to add files" },
          ],
        },
      ],
    },
  ],
  preview: {
    title: "What follows from it",
    run: (s) => {
      const at = s.get("steps").split(",").indexOf("revoke") + 1;
      return [
        { text: `Strangers can use the old key until step ${at}${at <= 3 ? "." : ", and that is long."}`, good: at <= 3 },
        s.before("steps", "newkey", "switch") ? { text: "The app gets a key that exists.", good: true } : { text: "The app is given a key before it exists, and fails.", good: false },
        s.get("where") === "store" || s.get("where") === "env" ? { text: "The next person who sees the code sees no key.", good: true } : { text: "Everyone who sees the code or the chat has the key.", good: false },
        s.get("rights") === "needed" ? { text: "If the new key leaks one day, only one folder is in danger.", good: true } : s.get("rights") === "read" ? { text: "The app cannot save new files.", good: false } : { text: "If the new key leaks one day, all files are in danger again.", good: false },
      ];
    },
  },
  goals: [
    { text: "The old key soon stops working", check: (s) => (s.get("steps").split(",").indexOf("revoke") <= 2 ? null : "The old key works for too long. What can wait until it is invalid?") },
    {
      text: "The steps build on each other",
      check: (s) => {
        for (const [a, b, why] of BEFORE) if (!s.before("steps", a, b)) return why;
        return s.before("steps", "log", "scan") ? null : "Customers may be harmed already. Find out before you improve how you work.";
      },
    },
    { text: "The new key is not in the code", check: (s) => (["store", "env"].includes(s.get("where")) ? null : s.get("where") === "base" ? "Base64 is only another way to write it. Anyone can turn it back." : s.get("where") === "chat" ? "Too many people and programs can read a chat." : "A private repository is copied to many computers, and can become public again.") },
    { text: "The new key can do what the app needs, and no more", check: (s) => (s.get("rights") === "needed" ? null : s.get("rights") === "read" ? "The app also has to add files." : "The new key can do as much harm as the old one.") },
  ],
  hints: [
    "Ask of each step: does it stop the harm, show the harm, or prevent the next one? Stopping comes first.",
    "Removing the key from the code does not make it secret again. It was public for a day.",
    "You can make the new key before or after the old one becomes invalid. The first keeps the app running, and the second is quicker.",
    "A good place for a key is outside the code, and only the app and few people can read it.",
  ],
  solution: [
    { set: { steps: "revoke,newkey,switch,log,clean,scan" }, say: "Make the old key invalid at once. Then make a new one, and give it to the app." },
    { set: {}, say: "Look in the log whether someone used the old key. If so, this is an incident, and customers may have to be told." },
    { set: {}, say: "Only then remove the key from the code, and switch on the check for the future." },
    { set: { where: "store", rights: "needed" }, say: "Keep the new key in a secret store, or in the protected settings of the hosting service. Allow it only what the app needs." },
  ],
  otherWays: [
    { steps: "newkey,switch,revoke,log,clean,scan", where: "env", rights: "needed" },
    { steps: "revoke,log,newkey,switch,scan,clean", where: "store", rights: "needed" },
  ],
  recap: [
    "- A secret that was public once is no secret any more. Make it invalid, whatever else you do.\n- Removing it from the code is tidying up, and not a repair.\n- The log tells you whether it is over or whether an incident has begun.\n- Keep secrets outside the code, with few rights, and make it easy to replace them.",
  ],
  sources: [cheat("Secrets_Management"), link("GitHub Docs: Removing sensitive data from a repository", "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository")],
};
