import { type Kind, oneOf, PARTS, percent } from "../../../../labs/design.js";
import type { DesignLab, DesignState, Goal, Lab } from "../../../../labs/types.js";
import { link } from "../sources.js";

const ENOUGH = 0.999;

/** The part that gets the most over what it can do. */
const tooBusy = (s: DesignState, failed: Kind | null = null) => {
  const [kind, busy] = (Object.entries(s.peak(failed).busy) as [Kind, number][]).sort((a, b) => b[1] - a[1])[0] ?? [];
  return kind && busy! > 1 ? ` ${PARTS[kind].many && (s.design.parts[kind] ?? 0) > 1 ? `The ${PARTS[kind].many.toLowerCase()} get` : `The ${PARTS[kind].name.toLowerCase()} gets`} more than it can do.`.replace(/get more than it/, "get more than they") : " Is everything connected?";
};
const holds: Goal<DesignState> = {
  text: "At the peak, every request is answered",
  check: (s) => (s.peak().ok >= ENOUGH ? null : `At the peak, only ${percent(s.peak().ok)} of the requests are answered.${tooBusy(s)}`),
};
const survives = (kinds: Kind[], text: string): Goal<DesignState> => ({
  text,
  check: (s) => {
    if (s.peak().ok < ENOUGH) return "It does not hold at the peak yet, even when all parts work.";
    for (const k of s.breakable.filter((b) => kinds.includes(b))) {
      const { ok } = s.peak(k);
      if (ok < ENOUGH) return `${oneOf(k, s.design.parts[k]!)} fails at the peak, and only ${percent(ok)} is answered.`;
    }
    return null;
  },
});
const budget = (coins: number): Goal<DesignState> => ({ text: `It costs at most ${coins} coins a month`, check: (s) => (s.cost <= coins ? null : `It costs ${s.cost} coins. What does little work?`) });
const pageIn = (ms: number): Goal<DesignState> => ({
  text: `At the peak, a page takes less than ${ms} milliseconds`,
  check: (s) => (s.peak().reads < ENOUGH ? "Not all pages are answered at the peak yet." : s.peak().pageMs < ms ? null : `A page takes ${Math.round(s.peak().pageMs)} milliseconds. Look for the busiest part.`),
});

const WELL = link("AWS Well-Architected Framework: Reliability", "https://docs.aws.amazon.com/wellarchitected/latest/framework/reliability.html");

const growingShop: DesignLab = {
  kind: "design",
  id: "lab-growing-shop",
  title: "One server is not enough",
  unit: "scale",
  minutes: 6,
  task: [
    "A shop for houseplants runs on one web server and one database. In spring, three times as many people come, and the shop breaks down every weekend.",
    "Change the design so that it holds at the peak, also on a day when one web server breaks. A few minutes without the database would be acceptable this year.",
  ],
  traffic: { reads: 500, writes: 20, files: 0, jobs: false },
  peak: 3,
  budget: 14,
  start: "server db users>server server>db",
  goals: [holds, survives(["server"], "It also holds at the peak when one web server fails"), pageIn(150), budget(14)],
  hints: [
    "Move the slider to the peak, and look which part is busier than 100%.",
    "Select the web server and add more. How many are left when one of them fails, and can they carry everything?",
    "Without anything in front of them, visitors are also sent to the broken server. Which part knows who is down?",
    "Put a load balancer between the visitors and the web servers, and remove the direct connection.",
  ],
  solution: [
    { say: "At the peak, 1,560 requests arrive each second. One web server does 1,000, so you need two." },
    { say: "When one of two fails, the other cannot carry it all. So take three." },
    { design: "lb server*3 db users>lb lb>server server>db", say: "Add a load balancer. Connect visitors to it, and it to the web servers. Remove the connection from the visitors to the servers." },
    { say: "The database does 2,000 a second and is at 78%. It can stay as it is." },
  ],
  otherWays: ["lb server*4 db users>lb lb>server server>db", "lb server*3 cache db users>lb lb>server server>db server>cache"],
  recap: [
    "- Count for the day on which one server is missing: as many as you need, and one more.\n- Several servers help only if something notices when one is down. That is the load balancer.\n- Web servers can be added easily because they keep no data of their own. The database cannot.\n- The next bottleneck is already in sight: at the peak, the database is at 78%.",
  ],
  sources: [WELL, link("AWS: What is load balancing?", "https://aws.amazon.com/what-is/load-balancing/")],
};

const tooMuch: DesignLab = {
  kind: "design",
  id: "lab-too-much",
  title: "Smaller is better",
  unit: "scale",
  minutes: 5,
  task: [
    "The chess club of a town has a website with a few thousand members. A volunteer built it like the systems of large companies, and now the club cannot pay for it.",
    "Take away what is not needed. The site must still hold on the evening of the big tournament, with three times the usual visitors, and when one web server fails. If the database breaks, the club restores last night's backup. That is good enough here.",
  ],
  traffic: { reads: 60, writes: 2, files: 40, jobs: false },
  peak: 3,
  budget: 10,
  start: "cdn lb storage server*8 queue cache*2 db worker*4 replica*3 users>cdn users>lb cdn>storage lb>server server>cache server>db server>replica server>queue db>replica queue>worker",
  goals: [holds, survives(["server"], "It also holds when one web server fails"), budget(10)],
  hints: [
    "Move the slider to the peak, and look how busy the parts are. Most of them have nothing to do.",
    "How many requests arrive each second at the peak? How many does a single web server do?",
    "Ask of each part: what would go wrong today without it? If the answer is nothing, remove it.",
    "Files can come from the web servers as well. When you remove the CDN, the visitors reach the files through the load balancer.",
  ],
  solution: [
    { say: "At the peak, about 300 requests arrive each second. One web server does 1,000, and the database 2,000." },
    { say: "Remove the CDN, the file storage, the caches, the copies, the queue and the workers. Each solves a problem that the club does not have." },
    { design: "lb server*2 db users>lb lb>server server>db", say: "Keep two web servers, so that one may fail, the load balancer that notices it, and the database. That costs 9 coins instead of 45." },
  ],
  otherWays: ["lb storage server*2 db users>lb users>storage lb>server server>db"],
  recap: [
    "- Count first. A few hundred requests a second are little for one server.\n- Every part costs money, and someone has to look after it, update it and understand it.\n- Add a part when you can name the problem that it solves, and measure it.\n- Less is allowed to fail where that does little harm. What the site is for decides, not what large companies do.",
  ],
  sources: [link("AWS Well-Architected Framework: Cost optimization", "https://docs.aws.amazon.com/wellarchitected/latest/framework/cost-optimization.html")],
};

const tiredDatabase: DesignLab = {
  kind: "design",
  id: "lab-tired-database",
  title: "The tired database",
  unit: "cache",
  minutes: 6,
  task: [
    "A recipe site has grown. Six web servers stand behind a load balancer, and still the pages are slow in the evening, when twice as many people cook. Most of them read the same few hundred recipes. New ones are written rarely.",
    "Find the part that holds everything up, and relieve it. There are two quite different ways to do so.",
  ],
  traffic: { reads: 2000, writes: 50, files: 0, jobs: false },
  peak: 2,
  budget: 26,
  start: "lb server*6 db users>lb lb>server server>db",
  goals: [
    holds,
    pageIn(160),
    {
      text: "No part is more than 80% busy at the peak",
      check: (s) => {
        const [kind, busy] = (Object.entries(s.peak().busy) as [Kind, number][]).sort((a, b) => b[1] - a[1])[0] ?? [];
        return busy !== undefined && busy <= 0.8 ? null : kind ? `${PARTS[kind].many && (s.design.parts[kind] ?? 0) > 1 ? PARTS[kind].many : PARTS[kind].name}: ${Math.round(busy! * 100)}% busy.` : "Nothing is connected.";
      },
    },
    budget(26),
  ],
  hints: [
    "Would more web servers help? Look at the peak which part is over 100%.",
    "The database gets 4,100 requests a second and does 2,000. 4,000 of them only read.",
    "One way: many people read the same. Where could the answers be remembered?",
    "The other way: let copies of the database answer reads. A copy needs two connections, one from the database and one from the web servers. Count how many you need, as each one also writes down every change.",
  ],
  solution: [
    { say: "The database is at 205%. The web servers are fine." },
    { design: "lb server*6 cache db users>lb lb>server server>cache server>db", say: "Add a cache, and connect the web servers to it. Nine of ten reads no longer reach the database, and it is at 25%." },
    { say: "The other way: two copies of the database. Then three share the reads, and each is at 72%. It costs more, but the data is always fresh from a database, and a copy can take over if the database fails." },
  ],
  otherWays: ["lb server*6 db replica*2 users>lb lb>server server>db server>replica db>replica", "lb server*6 cache db replica users>lb lb>server server>cache server>db server>replica db>replica"],
  recap: [
    "- Find the busiest part before you add anything. More web servers would only have sent more questions to the database.\n- A cache is strong when many people read the same thing. It can show something that is a little old.\n- Copies of the database help with reads of every kind. They do not help with changes, as each copy has to write them too.\n- Try what happens when the cache fails: the database gets everything at once. A cache that you cannot do without needs a second one.",
  ],
  sources: [link("AWS: Caching strategies", "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html"), link("PostgreSQL: High Availability, Load Balancing, and Replication", "https://www.postgresql.org/docs/current/high-availability.html")],
};

const heavyPictures: DesignLab = {
  kind: "design",
  id: "lab-heavy-pictures",
  title: "Pictures from far away",
  unit: "cache",
  minutes: 6,
  task: [
    "A museum shows its paintings online. Each page has many large pictures, and all of them come from the three web servers. Visitors sit all over the world. When a newspaper writes about the museum, the traffic doubles and pictures stay empty.",
    "Change the design so that pictures arrive quickly everywhere, without buying a dozen servers.",
  ],
  traffic: { reads: 400, writes: 10, files: 6000, jobs: false },
  peak: 2,
  budget: 16,
  start: "lb server*3 db users>lb lb>server server>db",
  goals: [
    holds,
    { text: "At the peak, a picture takes less than 60 milliseconds", check: (s) => (s.peak().files < ENOUGH ? "Not all pictures arrive at the peak yet." : s.peak().fileMs < 60 ? null : `A picture takes ${Math.round(s.peak().fileMs)} milliseconds. It still comes from far away.`) },
    budget(16),
  ],
  hints: [
    "How many of the requests are pictures, and how many are pages? Look at what the web servers get.",
    "A picture is the same for everyone. Nobody has to compute it, and it can be kept close to the visitors.",
    "A CDN needs a connection from the visitors, and one to the place where it gets what it does not have yet.",
    "The CDN can get pictures from a file storage, or from the web servers. Both work here. The pages still need their way to the web servers.",
  ],
  solution: [
    { say: "15 of 16 requests are pictures. The web servers are at 427% at the peak." },
    { design: "cdn lb storage server*3 db users>cdn users>lb cdn>storage lb>server server>db", say: "Add a CDN and a file storage. Connect the visitors to the CDN, and the CDN to the storage. Leave the way of the pages as it is." },
    { say: "It works without the storage too: connect the CDN to the load balancer. Then the web servers still hand out one picture in 20." },
  ],
  otherWays: [
    "cdn lb server*3 db users>cdn users>lb cdn>lb lb>server server>db",
    "cdn lb server*3 db users>cdn cdn>lb lb>server server>db",
    "cdn lb storage server*2 db users>cdn cdn>storage cdn>lb lb>server server>db",
  ],
  recap: [
    "- Split the traffic by kind. Files that are the same for everyone need no web server.\n- A CDN helps twice: it takes the load away, and it is close to the visitors. Distance costs time that no faster server wins back.\n- Keep the originals in a file storage, which grows by itself.\n- When a file changes, give it a new name. Then no old copy gets in the way.",
  ],
  sources: [link("MDN: CDN", "https://developer.mozilla.org/en-US/docs/Glossary/CDN"), link("MDN: HTTP caching", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching")],
};

const workersKeepUp = (minutes: number, what: string): Goal<DesignState> => ({
  text: `After an hour of peak, all ${what} within ${minutes / 60} hours`,
  check: (s) => {
    const { asked, can } = s.normal("worker").jobs;
    if (!s.design.links.includes("server>queue")) return "The web servers do the slow jobs themselves, while people wait.";
    if (!s.design.links.includes("queue>worker")) return "The jobs wait in the queue, and nobody does them.";
    if (can < asked) return "If one worker fails, the others do not even keep up in normal times.";
    const late = s.catchUp();
    return late <= minutes ? null : `It takes ${Math.round(late / 60)} hours until the queue is empty again.`;
  },
});

const slowTickets: DesignLab = {
  kind: "design",
  id: "lab-slow-tickets",
  title: "Nobody likes to wait",
  unit: "queues",
  minutes: 7,
  task: [
    "A small cinema sells tickets online. With each order, the web server also draws the ticket as a PDF and emails it. That takes most of a second. When a popular film starts its sale, five times as many people come, and orders get lost.",
    "Change the design so that orders go through quickly at the peak. The email may come later, but not much later.",
  ],
  traffic: { reads: 300, writes: 60, files: 0, jobs: true },
  jobName: "tickets",
  peak: 5,
  budget: 20,
  start: "lb server*3 db users>lb lb>server server>db",
  goals: [
    holds,
    { text: "At the peak, an order takes less than 200 milliseconds", check: (s) => (s.peak().writes < ENOUGH ? "Not all orders go through at the peak yet." : s.peak().writeMs < 200 ? null : `An order takes ${Math.round(s.peak().writeMs)} milliseconds.`) },
    workersKeepUp(120, "tickets are sent"),
    budget(20),
  ],
  hints: [
    "What keeps the web servers busy? One ticket is as much work as 20 requests.",
    "Does the visitor have to wait until the email is sent? What do they need to know at once?",
    "With a queue, the web server only writes down that a ticket is needed. Who does the work then?",
    "The workers need not keep up at the peak, as the queue waits for them. But afterwards they have to catch up. Add one and look at the numbers.",
  ],
  solution: [
    { say: "At the peak there are 300 orders a second. Their tickets are as much work as 6,000 requests." },
    { say: "Add a queue and connect the web servers to it. An order is then only written down." },
    { design: "lb server*3 queue db worker*3 users>lb lb>server server>db server>queue queue>worker", say: "Add three workers, and connect the queue to them. Together they do 150 tickets a second. At the peak, tickets wait. Afterwards, the workers catch up in about 100 minutes, and one of them may fail." },
  ],
  otherWays: ["lb server*3 queue db worker*6 users>lb lb>server server>db server>queue queue>worker", "lb server*3 queue db worker*4 cache users>lb lb>server server>db server>cache server>queue queue>worker"],
  recap: [
    "- Ask what the visitor has to wait for. Everything else can go into a queue.\n- A queue evens out a peak. The workers are sized for the day, and not for the busiest minute.\n- But they must be faster than the normal traffic, or they never catch up.\n- Watch how long the oldest job has been waiting. That tells you more than the number of jobs.\n- A job can run twice, for example when a worker fails in the middle. Make sure that this does no harm.",
  ],
  sources: [link("AWS Builders' Library: Avoiding insurmountable queue backlogs", "https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/"), link("Microsoft: Queue-Based Load Leveling pattern", "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling")],
};

const onePartFails: DesignLab = {
  kind: "design",
  id: "lab-one-part-fails",
  title: "Whatever breaks tonight",
  unit: "reliable",
  minutes: 7,
  task: [
    "A hospital's page shows which pharmacy is open at night. It must work at all times, above all during the flu season, when twice as many people look. So far it breaks down about once a month, each time for another reason.",
    "Change the design so that **any one part** may fail at the peak without anyone noticing.",
  ],
  traffic: { reads: 800, writes: 40, files: 0, jobs: false },
  peak: 2,
  budget: 20,
  start: "lb server*2 cache db users>lb lb>server server>cache server>db",
  goals: [
    holds,
    survives(["server"], "One web server may fail at the peak"),
    survives(["cache", "db", "replica"], "The cache, the database or a copy of it may fail at the peak"),
    budget(20),
  ],
  hints: [
    "Below the slider you can let one part fail. Try each of them at the peak.",
    "One of two web servers fails: what does the other one get, and what can it do?",
    "Who takes the place of the database? It needs to have the data already, and the web servers must be able to reach it.",
    "A copy needs a connection from the database and one from the web servers. Then try again what happens when the cache fails.",
  ],
  solution: [
    { say: "At the peak, 1,680 requests arrive each second. Two web servers can do that, but one cannot. So take three." },
    { design: "lb server*3 cache db replica users>lb lb>server server>cache server>db server>replica db>replica", say: "Add a copy of the database. Connect the database to it, and the web servers as well. If the database fails, the copy takes its place." },
    { say: "If the cache fails, the database and its copy share the reads, and can do that. The cache could even go: without it, the design also holds and costs less." },
  ],
  otherWays: ["lb server*3 db replica users>lb lb>server server>db server>replica db>replica", "lb server*3 cache*2 db replica users>lb lb>server server>cache server>db server>replica db>replica"],
  recap: [
    "- Go through the parts one by one and ask: what if this one is gone? A part without a stand-in is a single point of failure.\n- What is left must be able to carry the whole load, at the peak as well.\n- A copy only helps if the way to it is there and has been tried. Practice the change before you need it.\n- A copy is not a backup. Whoever deletes something by mistake deletes it in the copy too.\n- In real life, copies stand in another building, as power and network fail for a whole one.",
  ],
  sources: [WELL, link("PostgreSQL: Failover", "https://www.postgresql.org/docs/current/warm-standby-failover.html")],
};

const ticketNight: DesignLab = {
  kind: "design",
  id: "lab-ticket-night",
  title: "Ten times the traffic by Friday",
  unit: "feeds",
  minutes: 12,
  task: [
    "A festival sells its tickets on Friday at noon. The organizers expect **ten times** the usual traffic for an hour: people look at the program and its pictures, and those who buy get their ticket by email.",
    "The design has done well so far. Prepare it for Friday. One part may fail even then, and people should hardly wait. Work from one bottleneck to the next.",
  ],
  traffic: { reads: 500, writes: 40, files: 800, jobs: true },
  jobName: "tickets",
  peak: 10,
  budget: 44,
  start: "lb server*4 db users>lb lb>server server>db",
  goals: [
    holds,
    survives(["server", "cache", "db", "replica"], "It also holds at the peak when any one server, cache or database fails"),
    {
      text: "At the peak, pages and orders take less than 250 milliseconds",
      check: (s) => {
        const { reads, writes, pageMs, writeMs } = s.peak();
        if (reads < ENOUGH || writes < ENOUGH) return "Not everything is answered at the peak yet.";
        return Math.max(pageMs, writeMs) < 250 ? null : pageMs >= 250 ? `A page takes ${Math.round(pageMs)} milliseconds.` : `An order takes ${Math.round(writeMs)} milliseconds.`;
      },
    },
    workersKeepUp(120, "tickets are sent"),
    budget(44),
  ],
  hints: [
    "Three kinds of traffic need three answers: pictures, reading, and orders with their tickets. Start with what makes the most work.",
    "Pictures do not belong on the web servers, and sending tickets need not happen while people wait.",
    "Then look at the database at the peak. 5,000 reads and 400 orders a second are too much for it alone.",
    "Now let parts fail, one after the other. When the only cache is gone, who answers 5,000 reads? Either a second cache or more copies of the database help.",
    "Count the web servers for the moment when one is missing: 5,400 requests a second, and 1,000 for each.",
  ],
  solution: [
    { say: "Pictures: add a CDN and a file storage, and connect visitors, CDN and storage." },
    { say: "Tickets: add a queue with four workers. In normal times there are 40 tickets a second. After the peak, the workers catch up in 75 minutes." },
    { say: "Reading: add two caches, so that one may fail. Add a copy of the database, which can take its place." },
    { design: "cdn lb storage server*7 queue cache*2 db worker*4 replica users>cdn users>lb cdn>storage lb>server server>cache server>db server>replica server>queue db>replica queue>worker", say: "Web servers: 5,400 requests a second need six. With one more, one may fail. That costs 35 coins." },
    { say: "Without a cache it works as well, with more copies of the database. That costs more." },
  ],
  otherWays: [
    "cdn lb storage server*7 queue db worker*4 replica*4 users>cdn users>lb cdn>storage lb>server server>db server>replica server>queue db>replica queue>worker",
    "cdn lb server*8 queue cache*2 db worker*5 replica users>cdn cdn>lb lb>server server>cache server>db server>replica server>queue db>replica queue>worker",
    "cdn lb storage server*7 queue cache db worker*4 replica*3 users>cdn users>lb cdn>storage lb>server server>cache server>db server>replica server>queue db>replica queue>worker",
  ],
  recap: [
    "- Split the traffic by kind, and give each kind the part that suits it.\n- Remove one bottleneck, and look for the next one. It is always somewhere.\n- A cache that carries the load must not be alone. Without it, everything hits the database at once.\n- Test with real load before the day, and let parts fail on purpose while you watch.\n- Have something ready to switch off, such as the search, if it gets even worse than planned.",
  ],
  sources: [WELL, link("Google SRE Book: Addressing Cascading Failures", "https://sre.google/sre-book/addressing-cascading-failures/")],
};

/** In the order of the units. */
export const labs: Lab[] = [growingShop, tooMuch, tiredDatabase, heavyPictures, slowTickets, onePartFails, ticketNight];
