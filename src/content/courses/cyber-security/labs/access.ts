import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { cheat, link, nist, top10 } from "../sources.js";

const LEVEL: Record<string, number> = { none: 0, read: 1, write: 2 };
/** What each job needs, and the most that is still sensible. */
const NEEDS: Record<string, [number, number]> = {
  "desk.visits": [2, 2], "desk.notes": [0, 0], "desk.bills": [0, 1], "desk.accounts": [0, 0],
  "vet.visits": [1, 2], "vet.notes": [2, 2], "vet.bills": [0, 1], "vet.accounts": [0, 0],
  "books.visits": [0, 1], "books.notes": [0, 0], "books.bills": [2, 2], "books.accounts": [0, 0],
  "it.visits": [0, 0], "it.notes": [0, 0], "it.bills": [0, 0], "it.accounts": [2, 2],
};
const tooLittle = (s: BoardState, role: string) => Object.entries(NEEDS).filter(([f, [min]]) => f.startsWith(`${role}.`) && LEVEL[s.get(f)]! < min);
const tooMuch = (s: BoardState) => Object.entries(NEEDS).filter(([f, [, max]]) => LEVEL[s.get(f)]! > max).map(([f]) => f);

export const clinicRights: BoardLab = {
  kind: "board",
  id: "lab-clinic-rights",
  title: "Who may do what at the clinic",
  unit: "permissions",
  minutes: 7,
  task: [
    "Willow Pets is an animal clinic. When it opened, everyone got the right to change everything, because that was quick. Now 14 people work there. Give each role what its work needs, and no more:",
    "- The **front desk** books and moves visits.\n- **Vets** look up their visits, and write the medical notes.\n- **Bookkeeping** writes the bills.\n- **IT** sets up accounts for new people. It does not need to see data of customers for that.",
    "In some places more than one choice is sensible. The list at the end shows what happens with your choices.",
  ],
  parts: [
    {
      kind: "table", title: "Rights",
      rows: [{ id: "desk", text: "Front desk" }, { id: "vet", text: "Vets" }, { id: "books", text: "Bookkeeping" }, { id: "it", text: "IT" }],
      columns: [{ id: "visits", text: "Visits" }, { id: "notes", text: "Medical notes" }, { id: "bills", text: "Bills" }, { id: "accounts", text: "Accounts and roles" }],
      options: [{ id: "write", text: "Read and change" }, { id: "read", text: "Only read" }, { id: "none", text: "No access" }],
      start: {},
    },
  ],
  preview: {
    title: "A day at the clinic",
    run: (s) => {
      const can = (f: string, level: string) => LEVEL[s.get(f)]! >= LEVEL[level]!;
      const row = (wanted: boolean, yes: string, no: string, is: boolean) => ({ text: is ? yes : no, good: is === wanted });
      const deskHacked = ["visits", "notes", "bills", "accounts"].filter((c) => can(`desk.${c}`, "write")).length;
      return [
        row(true, "The front desk moves a visit to Friday.", "The front desk cannot move a visit, and the phone keeps ringing.", can("desk.visits", "write")),
        row(true, "A vet sees who comes next, and writes a note.", "A vet cannot do their work.", can("vet.visits", "read") && can("vet.notes", "write")),
        row(true, "Bookkeeping sends a bill.", "Bookkeeping cannot send a bill.", can("books.bills", "write")),
        row(true, "IT sets up the account of a new vet.", "Nobody can set up the account of a new vet.", can("it.accounts", "write")),
        row(false, "Someone who is not a vet can read the medical notes.", "Only vets read the medical notes.", ["desk", "books", "it"].some((r) => can(`${r}.notes`, "read"))),
        row(false, "Someone outside IT can give themselves more rights.", "Nobody outside IT can give themselves more rights.", ["desk", "vet", "books"].some((r) => can(`${r}.accounts`, "write"))),
        row(false, "An attacker who takes over the front desk's computer can change much more than visits.", "An attacker who takes over the front desk's computer can change visits, and nothing else.", deskHacked > 1),
      ];
    },
  },
  goals: [
    { text: "Everyone can do their work", check: (s) => { const role = ["desk", "vet", "books", "it"].find((r) => tooLittle(s, r).length > 0); return role ? `${{ desk: "The front desk", vet: "A vet", books: "Bookkeeping", it: "IT" }[role]} is missing a right that the work needs.` : null; } },
    { text: "Medical notes stay with the vets", check: (s) => (["desk", "books", "it"].some((r) => s.get(`${r}.notes`) !== "none") ? "Someone who does not treat animals can still open the medical notes." : null) },
    { text: "Nobody has rights that their work does not need", check: (s) => { const n = tooMuch(s).length; return n === 0 ? null : n === 1 ? "One right is still larger than the work needs." : `${n} rights are still larger than the work needs.`; } },
  ],
  hints: [
    "Go row by row. Read the sentence about the role, and give only what it names. Everything else starts with \"No access\".",
    "Changing includes reading. To look something up, \"Only read\" is enough.",
    "Whoever can change accounts and roles can give themselves everything. Who really needs that?",
    "IT looks after the system. That is no reason to read the data in it.",
  ],
  solution: [
    { set: { "desk.visits": "write", "desk.notes": "none", "desk.bills": "read", "desk.accounts": "none" }, say: "Front desk: read and change visits. Reading bills can be useful for questions at the desk, and no access is fine too. Nothing else." },
    { set: { "vet.visits": "read", "vet.notes": "write", "vet.bills": "none", "vet.accounts": "none" }, say: "Vets: read visits, and read and change medical notes." },
    { set: { "books.visits": "read", "books.notes": "none", "books.bills": "write", "books.accounts": "none" }, say: "Bookkeeping: read and change bills. Reading visits helps to check them." },
    { set: { "it.visits": "none", "it.notes": "none", "it.bills": "none", "it.accounts": "write" }, say: "IT: accounts and roles, and no data of customers." },
  ],
  otherWays: [
    Object.fromEntries(Object.entries(NEEDS).map(([f, [min]]) => [f, Object.keys(LEVEL)[min]!])),
    Object.fromEntries(Object.entries(NEEDS).map(([f, [, max]]) => [f, Object.keys(LEVEL)[max]!])),
  ],
  recap: [
    "- Start from nothing and add what the work needs. Taking away from \"everything\" always forgets something.\n- Reading is a right too. For medical data it is the most important one.\n- The right to hand out rights is the most powerful of all. Few people should have it, and its use belongs in a log.\n- Small rights protect people as well: nobody can be blamed for what they could not do.\n- Check the list again when someone changes jobs.",
  ],
  sources: [cheat("Authorization"), top10("A01", "Broken Access Control")],
};

const FROM = [{ id: "any", text: "Anywhere" }, { id: "office", text: "The office and its VPN" }, { id: "app", text: "Only the web server" }, { id: "none", text: "Nobody" }];

export const firewallRules: BoardLab = {
  kind: "board",
  id: "lab-firewall-rules",
  title: "Close the open ports",
  unit: "network",
  minutes: 6,
  task: [
    "Paper Kite sells kites on the internet. Its shop has two servers: one for the website, and one with the database. Both stand directly on the internet, and every port is open to everyone.",
    "Decide who may reach what. Customers must be able to shop. Two people look after the servers, from the office or through its VPN. The website keeps its orders in the database. Nobody uses Telnet any more.",
  ],
  parts: [
    {
      kind: "choose", title: "Who may connect?",
      fields: [
        { id: "https", label: "Website, port 443 (HTTPS)", options: FROM.filter((f) => f.id !== "app"), start: "any" },
        { id: "http", label: "Website, port 80 (HTTP, only sends people on to HTTPS)", options: FROM.filter((f) => f.id !== "app"), start: "any" },
        { id: "ssh", label: "Website, port 22 (SSH, to look after it)", options: FROM.filter((f) => f.id !== "app"), start: "any" },
        { id: "telnet", label: "Website, port 23 (Telnet, without encryption)", options: FROM.filter((f) => f.id !== "app"), start: "any" },
        { id: "db", label: "Database, port 5432", options: FROM, start: "any" },
        { id: "dbssh", label: "Database server, port 22 (SSH)", options: FROM, start: "any" },
      ],
    },
  ],
  preview: {
    title: "Who gets through",
    run: (s) => [
      s.get("https") === "any" ? { text: "A customer opens the shop.", good: true } : { text: "A customer cannot open the shop.", good: false },
      s.get("db") === "app" || s.get("db") === "any" ? { text: "The website saves an order.", good: true } : { text: "The website cannot reach the database, so no order is saved.", good: false },
      ["office", "any"].includes(s.get("ssh")) ? { text: "An administrator signs in to the web server from the office.", good: true } : { text: "The administrators are locked out of the web server.", good: false },
      s.get("dbssh") !== "none" ? { text: "An administrator can reach the database server for updates.", good: true } : { text: "Nobody can install updates on the database server.", good: false },
      s.get("ssh") === "any" || s.get("dbssh") === "any" || s.get("telnet") === "any" ? { text: "Strangers try passwords on your servers all day.", good: false } : { text: "Strangers find no sign-in to try passwords on.", good: true },
      s.get("db") === "any" ? { text: "Strangers can talk to the database directly.", good: false } : { text: "Strangers cannot reach the database.", good: true },
    ],
  },
  goals: [
    { text: "Customers can shop, and orders are saved", check: (s) => (s.get("https") !== "any" ? "Customers come from anywhere, and need HTTPS." : ["app", "any"].includes(s.get("db")) ? null : "The website has to reach the database.") },
    { text: "The database answers only to the website", check: (s) => (s.get("db") === "app" ? null : "More than the website can reach the database.") },
    {
      text: "The two administrators can work, and strangers cannot try",
      check: (s) => (s.get("ssh") === "none" || s.get("dbssh") === "none" ? "The administrators are locked out of a server." : s.get("ssh") === "any" || s.get("dbssh") === "any" ? "SSH is still open to the whole internet." : null),
    },
    { text: "What nobody uses is closed", check: (s) => (s.get("telnet") === "none" ? null : "Nobody uses Telnet any more, and it sends passwords unencrypted.") },
  ],
  hints: [
    "Ask of each port: who needs it to do something? Everyone else has no business there.",
    "Who talks to the database? Not the customers, only the website.",
    "The administrators always come from the office or through its VPN. So that is the only place from which SSH has to work.",
    "What nobody uses should be closed for everyone. Better still, switch it off.",
  ],
  solution: [
    { set: { https: "any", http: "any" }, say: "Leave HTTPS open to everyone. HTTP can stay open to send people on to HTTPS, or be closed." },
    { set: { ssh: "office", dbssh: "office" }, say: "Allow SSH only from the office and its VPN. For the database server, going through the web server works too." },
    { set: { db: "app" }, say: "Let only the website reach the database." },
    { set: { telnet: "none" }, say: "Close Telnet for everyone." },
  ],
  otherWays: [
    { http: "none", ssh: "office", dbssh: "app", db: "app", telnet: "none" },
    { http: "any", ssh: "office", dbssh: "app", db: "app", telnet: "none" },
  ],
  recap: [
    "- Start with everything closed, and open what someone needs.\n- A database does not belong on the open internet. Only the program that uses it should reach it.\n- Put sign-ins for administrators behind a VPN or something like it.\n- A firewall is one layer. Passwords, updates and encryption are still needed behind it.",
  ],
  sources: [nist("sp/800/41/r1/final", "SP 800-41 Rev. 1, Guidelines on Firewalls and Firewall Policy"), cheat("Network_Segmentation")],
};

export const signInRules: BoardLab = {
  kind: "board",
  id: "lab-sign-in-rules",
  title: "Better rules for signing in",
  unit: "passwords",
  minutes: 7,
  task: [
    "The online school Lighthouse has sign-in rules from 2009. People write their passwords on notes, and accounts still get taken over. Choose better rules.",
    "Below you see how the rules stand up to four attacks, and how people cope with them. There is more than one good combination.",
  ],
  parts: [
    {
      kind: "choose", title: "Rules",
      fields: [
        { id: "length", label: "Shortest password", options: [{ id: "6", text: "6 characters" }, { id: "8", text: "8 characters" }, { id: "15", text: "15 characters" }], start: "6" },
        { id: "mix", label: "Must it have capitals, digits and symbols?", options: [{ id: "yes", text: "Yes, all of them" }, { id: "no", text: "No, any characters" }], start: "yes" },
        { id: "change", label: "When must it be changed?", options: [{ id: "90", text: "Every 90 days" }, { id: "never", text: "Never" }, { id: "leak", text: "When it may have leaked" }], start: "90" },
        { id: "list", label: "Is a new password compared with leaked ones?", options: [{ id: "no", text: "No" }, { id: "yes", text: "Yes, and refused if it is there" }], start: "no" },
        { id: "limit", label: "Wrong attempts", options: [{ id: "none", text: "As many as one likes" }, { id: "slow", text: "Slower after a few, and a limit" }, { id: "lock", text: "Locked for good after three" }], start: "none" },
        { id: "factor", label: "Second proof", options: [{ id: "none", text: "None" }, { id: "app", text: "A code from an app" }, { id: "passkey", text: "A passkey, bound to the site" }], start: "none" },
        { id: "store", label: "How the server keeps passwords", options: [{ id: "plain", text: "As they are" }, { id: "sha", text: "Hashed with plain SHA-256" }, { id: "argon", text: "Hashed with Argon2id and a salt" }], start: "sha" },
      ],
    },
  ],
  preview: {
    title: "How the rules hold up",
    run: (s) => {
      const factor = s.get("factor");
      const long = s.get("length") === "15" || (s.get("length") === "8" && factor !== "none");
      return [
        s.get("limit") === "none" ? { text: "**Guessing:** a program tries passwords all night.", good: false } : { text: "**Guessing:** it gets nowhere.", good: true },
        factor !== "none" ? { text: "**Passwords leaked elsewhere:** they are not enough to get in.", good: true } : s.get("list") === "yes" ? { text: "**Passwords leaked elsewhere:** known ones are refused here.", good: true } : { text: "**Passwords leaked elsewhere:** they open accounts here as well.", good: false },
        factor === "passkey" ? { text: "**A false sign-in page:** the passkey does not work there.", good: true } : factor === "app" ? { text: "**A false sign-in page:** a quick attacker passes the code on and gets in. Much harder than without one.", good: true } : { text: "**A false sign-in page:** whoever types the password there has lost the account.", good: false },
        s.get("store") === "argon" && long ? { text: "**The password table gets stolen:** each guess costs the attacker time and memory.", good: true } : s.get("store") === "argon" ? { text: "**The password table gets stolen:** the shortest passwords are still found.", good: false } : { text: `**The password table gets stolen:** ${s.get("store") === "plain" ? "every password can be read" : "billions of guesses a second find most of them"}.`, good: false },
        s.get("mix") === "yes" || s.get("change") === "90" ? { text: "**People:** they use `Summer2026!`, then `Autumn2026!`, and a note on the screen.", good: false } : s.get("limit") === "lock" ? { text: "**People:** anyone can lock them out by typing three wrong passwords.", good: false } : { text: "**People:** a few words in a row, or a password manager, are fine.", good: true },
      ];
    },
  },
  goals: [
    { text: "Passwords are long enough for what they protect", check: (s) => (s.get("length") === "15" || (s.get("length") === "8" && s.get("factor") !== "none") ? null : s.get("length") === "8" ? "8 characters are only enough together with a second proof." : "6 characters are too short.") },
    { text: "The rules do not drive people to bad habits", check: (s) => (s.get("mix") === "yes" ? "Rules for symbols lead to passwords that are easy to guess and hard to remember." : s.get("change") === "90" ? "Changing by the calendar leads to weak passwords that only count up." : s.get("change") === "never" ? "There is one good reason to change a password." : null) },
    { text: "Guessed, leaked and phished passwords do not open accounts", check: (s) => (s.get("limit") === "none" ? "Guessing has no limit yet." : s.get("limit") === "lock" ? "Three typing mistakes are common, and a stranger could lock everyone out." : s.get("list") !== "yes" ? "People reuse passwords. Compare new ones with those that have leaked." : s.get("factor") === "none" ? "A password typed into a false page still opens the account." : null) },
    { text: "A stolen table is of little use", check: (s) => (s.get("store") === "argon" ? null : s.get("store") === "sha" ? "SHA-256 is made to be fast, and that helps whoever guesses." : "Nobody should be able to read a password, not even you.") },
  ],
  hints: [
    "Length helps more than symbols. Think of several words in a row.",
    "NIST, the US standards body, asks for at least 15 characters if the password is the only proof, and at least 8 together with another one.",
    "A password needs changing when there is a sign that it leaked, and not because 90 days are over.",
    "To store passwords, use something that is slow on purpose.",
  ],
  solution: [
    { set: { length: "15", mix: "no", change: "leak" }, say: "At least 15 characters, any kind, and changed only when they may have leaked." },
    { set: { list: "yes", limit: "slow" }, say: "Refuse passwords known from leaks, and slow down wrong attempts." },
    { set: { factor: "passkey" }, say: "Offer passkeys, which do not work on a false page. With a second proof, 8 characters are enough as well." },
    { set: { store: "argon" }, say: "Keep only hashes made with Argon2id and a salt." },
  ],
  otherWays: [
    { length: "8", mix: "no", change: "leak", list: "yes", limit: "slow", factor: "app", store: "argon" },
    { length: "15", mix: "no", change: "leak", list: "yes", limit: "slow", factor: "app", store: "argon" },
  ],
  recap: [
    "- Long beats complicated. Allow password managers and pasting.\n- No forced mix and no changing by the calendar. Both are ruled out in NIST SP 800-63B-4.\n- Compare new passwords with leaked ones, and limit attempts.\n- A second proof helps against leaked passwords. Only one that is bound to the site, such as a passkey, also holds up against a false page.\n- Store passwords with a slow hash such as Argon2id.",
  ],
  sources: [link("NIST SP 800-63B-4, Authentication and Authenticator Management", "https://pages.nist.gov/800-63-4/sp800-63b.html"), cheat("Password_Storage"), cheat("Authentication")],
};

export const openStorage: BoardLab = {
  kind: "board",
  id: "lab-open-storage",
  title: "Files that everyone can read",
  unit: "cloud",
  minutes: 7,
  task: [
    "Maple Tours keeps all its files in cloud storage, in one place called `maple-files`. A customer has just found a stranger's passport scan with a search engine.",
    "Repair the settings. The pictures of the website must stay public. Customers must still be able to open **their own** travel papers in the app. And you want to know who opened the passport scans.",
  ],
  parts: [
    {
      kind: "choose", title: "Settings",
      fields: [
        {
          id: "pictures", label: "Website pictures", long: true, start: "same",
          options: [
            { id: "same", text: "Stay together with all other files in `maple-files`" },
            { id: "own", text: "Move to a storage place of their own, `maple-pictures`, which only holds public things" },
            { id: "cdn", text: "Move to a private place of their own, and a content delivery network shows them to the world" },
          ],
        },
        {
          id: "access", label: "Who may read `maple-files`?", long: true, start: "public",
          options: [
            { id: "public", text: "Everyone on the internet" },
            { id: "secret", text: "Everyone who knows the file's long random name" },
            { id: "signed", text: "Everyone who has an account with the cloud provider" },
            { id: "app", text: "Only the app" },
          ],
        },
        {
          id: "papers", label: "How does a customer open their papers?", long: true, start: "link",
          options: [
            { id: "link", text: "With a fixed link that works for anyone, for good" },
            { id: "check", text: "The app checks that the papers belong to them, and then hands over the file" },
            { id: "short", text: "The app checks that the papers belong to them, and then makes a link that works for five minutes" },
            { id: "mail", text: "Staff send them by email on request" },
          ],
        },
      ],
    },
    {
      kind: "choose", title: "More switches for the whole account",
      fields: [
        { id: "block", label: "Forbid public access to new storage places", options: [{ id: "off", text: "Off" }, { id: "on", text: "On" }], start: "off" },
        { id: "log", label: "Log who opens which file", options: [{ id: "off", text: "Off" }, { id: "on", text: "On" }], start: "off" },
        { id: "encrypt", label: "Encrypt the files on the provider's disks", options: [{ id: "off", text: "Off" }, { id: "on", text: "On" }], start: "on" },
      ],
    },
  ],
  preview: {
    title: "Who can open what",
    run: (s) => {
      const open = s.get("access") !== "app";
      const shown = s.get("pictures") !== "same" || s.get("access") === "public" || s.get("access") === "secret";
      const papers = s.get("papers");
      return [
        shown ? { text: "A visitor of the website sees the pictures.", good: true } : { text: "The website has no pictures any more.", good: false },
        open ? { text: `A stranger opens a passport scan${s.get("encrypt") === "on" ? ". The encryption does not help, because the storage decrypts it for whoever may read it" : ""}.`, good: false } : { text: "A stranger gets \"Access denied\" for a passport scan.", good: true },
        papers === "mail" ? { text: "A customer waits two days for their papers, which then lie in a mailbox.", good: false } : papers === "link" ? { text: open ? "A customer opens their papers, and so does anyone they forward the link to." : "The fixed link no longer works, and the customer cannot open their papers.", good: false } : { text: "A customer opens their own papers in the app, and nobody else's.", good: true },
        s.get("log") === "on" ? { text: "You can see who opens the scans from now on.", good: true } : { text: "You cannot tell who opens the scans.", good: false },
        s.get("block") === "on" ? { text: "A new storage place cannot become public by mistake.", good: true } : { text: "The next new storage place can become public by mistake.", good: false },
      ];
    },
  },
  goals: [
    { text: "No stranger can read the private files", check: (s) => (s.get("access") === "app" ? null : s.get("access") === "secret" ? "Long names get into histories, logs and search engines. They are not a check." : s.get("access") === "signed" ? "Anyone can make an account with the provider." : "Everyone on the internet can still read them.") },
    { text: "The website still shows its pictures", check: (s) => (s.get("pictures") === "same" ? "Public and private files are still in one place, so one setting has to fit both." : null) },
    { text: "Customers can open their own papers, and only those", check: (s) => (["check", "short"].includes(s.get("papers")) ? null : s.get("papers") === "mail" ? "That is slow, and mail is a poor place for papers." : "A fixed link works for everyone who gets hold of it.") },
    { text: "A mistake is harder to make, and would be seen", check: (s) => (s.get("block") === "off" ? "The next storage place could become public by mistake." : s.get("log") === "off" ? "Without a log you cannot say who opened a file." : null) },
  ],
  hints: [
    "One place has two kinds of files: some for everyone, some for nobody but their owner. What if they were apart?",
    "Encryption on the disks helps when a disk is stolen. It does not help when the storage itself hands out the file.",
    "The storage does not know whose passport it holds. Your app does, so the app has to check.",
    "The switches for the whole account protect you from the next mistake.",
  ],
  solution: [
    { set: { pictures: "own" }, say: "Move the pictures to a place of their own that holds nothing private. A content delivery network in front of a private place is as good." },
    { set: { access: "app" }, say: "Let only the app read `maple-files`." },
    { set: { papers: "short" }, say: "Let the app check whose papers they are, and then make a link that soon stops working. Handing over the file itself is fine too." },
    { set: { block: "on", log: "on" }, say: "Forbid public access for what comes later, and log who opens what." },
  ],
  otherWays: [
    { pictures: "cdn", access: "app", papers: "check", block: "on", log: "on" },
    { pictures: "own", access: "app", papers: "check", block: "on", log: "on", encrypt: "off" },
  ],
  recap: [
    "- Keep public and private files in different places.\n- A name that is hard to guess is not a check of who may see something.\n- Encryption on the disks does not help against a wrong setting: the storage decrypts for everyone it lets in.\n- Switch off public access for the whole account, and make exceptions on purpose.\n- And here, the work goes on: personal data was public, so the company has to find out who was affected and whether it must report it.",
  ],
  sources: [link("AWS: Blocking public access to your Amazon S3 storage", "https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html"), link("AWS: Sharing objects with presigned URLs", "https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html"), top10("A02", "Security Misconfiguration")],
};
