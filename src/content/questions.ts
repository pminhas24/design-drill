import type { Question } from "./types.js";

/**
 * The question bank. Every question and explanation here is original writing for Design Drill.
 * Rules for adding questions are in CONTRIBUTING.md.
 */
export const QUESTIONS: Question[] = [
  // ---------- caching ----------
  {
    id: "caching-1",
    topic: "caching",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Your app reads a user's profile on every page load, and profiles change a few times a month. Which caching approach fits best?",
    choices: [
      "Cache-aside: read from the cache, and on a miss load from the database and store it",
      "Write-through for every page view",
      "No cache, because profiles can change",
      "Cache the whole database in the browser",
    ],
    answer: 0,
    explanation:
      "Read-heavy data that changes rarely is the classic case for cache-aside. The app checks the cache first, fills it on a miss, and clears or updates the entry when the profile changes.",
  },
  {
    id: "caching-2",
    topic: "caching",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A popular cache key expires and thousands of requests hit the database at the same moment to rebuild it. What is this called, and what is a common fix?",
    choices: [
      "Cache stampede; let one request rebuild the value while others wait or get the stale copy",
      "Cache poisoning; sign every cache entry",
      "Cold start; add more database replicas only",
      "Thrashing; lower the cache size",
    ],
    answer: 0,
    explanation:
      "When many requests miss on the same hot key at once, they all rush the database. Fixes include a lock or single-flight so only one request recomputes, serving the stale value briefly, and adding random jitter to expiry times.",
  },
  {
    id: "caching-3",
    topic: "caching",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Which eviction policy removes the entry that has gone the longest without being read?",
    choices: ["LRU (least recently used)", "LFU (least frequently used)", "FIFO", "Random"],
    answer: 0,
    explanation:
      "LRU tracks recency of access and drops the entry untouched for the longest time. LFU counts how often an entry is used, and FIFO only looks at insertion order.",
  },
  {
    id: "caching-4",
    topic: "caching",
    difficulty: 3,
    kind: "short",
    prompt:
      "You cache product prices with a 10-minute TTL. A price drops for a flash sale, but some users still see the old price. Name two ways to shrink that window.",
    keyPoints: [
      "Invalidate or update the cache entry when the price is written",
      "Use a shorter TTL for data that changes often",
      "Publish change events that cache nodes subscribe to",
      "Re-check the price from the source at checkout",
    ],
    sampleAnswer:
      "Clear or overwrite the cached price as part of the write that changes it, and send a change event so every cache node drops its copy. As a safety net, read the live price from the database at checkout so a stale cache can never set the amount charged.",
    explanation:
      "A TTL only bounds how stale data can be. Explicit invalidation on write closes most of the gap, and checking the source of truth at the critical step protects correctness.",
  },
  {
    id: "caching-5",
    topic: "caching",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A cache answers 90 of every 100 lookups and the rest go to the database. What happens to database reads if the hit rate drops to 80 in 100?",
    choices: [
      "They double",
      "They rise by about 10 percent",
      "They stay the same",
      "They fall by half",
    ],
    answer: 0,
    explanation:
      "The database only sees misses. Going from 10 misses per 100 lookups to 20 doubles its read load, even though the hit rate moved by just ten points.",
  },
  {
    id: "caching-6",
    topic: "caching",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A weather widget shows the same city forecast to everyone, and the forecast is refreshed once an hour. Which cache key makes the best use of the cache?",
    choices: [
      "The city plus the forecast hour",
      "The user's id plus the city",
      "The full request, including its timestamp in milliseconds",
      "The user's session token",
    ],
    answer: 0,
    explanation:
      "Everyone in a city can share one entry, so the key should hold only what changes the answer. Adding a user id, session or exact timestamp splits identical forecasts into many entries that rarely get reused.",
  },
  {
    id: "caching-7",
    topic: "caching",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Bots keep requesting product ids that do not exist. Each request misses the cache and queries the database. What is a cheap fix?",
    choices: [
      "Cache the \"not found\" result for a short time",
      "Give real products a longer expiry time",
      "Move the cache onto larger machines",
      "Warm the cache with every real product at startup",
    ],
    answer: 0,
    explanation:
      "A normal cache only stores things that exist, so lookups for missing ids always fall through. Storing a short-lived \"not found\" marker stops repeats of the same id. The short expiry matters, because the id might be created later.",
  },
  {
    id: "caching-8",
    topic: "caching",
    difficulty: 3,
    kind: "choice",
    prompt:
      "A counter service uses a write-back cache: it confirms each write once it is in memory and copies it to the database every few seconds. What is the main risk?",
    choices: [
      "A cache crash can lose writes that were already confirmed",
      "Every write has to wait for the database",
      "Reads through the cache always return older values than the database",
      "The database receives more writes than it would without a cache",
    ],
    answer: 0,
    explanation:
      "Write-back is fast because the database is updated later, often with many changes combined into one. Until that copy happens, the only record is in the cache's memory. If the cache dies first, confirmed writes are gone.",
  },
  {
    id: "caching-9",
    topic: "caching",
    difficulty: 3,
    kind: "choice",
    prompt:
      "With cache-aside, a reader misses and loads value A from the database. Before it stores A in the cache, a writer updates the row to B and deletes the cache key. The reader then stores A. What is the result?",
    choices: [
      "The cache holds the old value A until it expires or is cleared again",
      "The cache holds B, because the delete happened after the read",
      "The database goes back to A",
      "The next read misses and loads B",
    ],
    answer: 0,
    explanation:
      "The delete ran before the stale value was stored, so it removed nothing. The cache now serves A while the database holds B. An expiry time limits the damage, and versioned or conditional cache writes can prevent it.",
  },
  {
    id: "caching-10",
    topic: "caching",
    difficulty: 2,
    kind: "short",
    prompt:
      "Each of your 20 web servers keeps its own in-memory cache. Describe one benefit and two problems compared with a single shared cache.",
    keyPoints: [
      "Reads are very fast because there is no network hop",
      "Servers can hold different versions of the same item, so users may see values flip",
      "Each server has to warm up on its own, so there are more misses and database reads",
      "The same item is stored many times, which wastes memory",
      "Clearing an item means telling every server",
    ],
    sampleAnswer:
      "Local memory is the fastest place to read from, since there is no network call. But the 20 copies can disagree after an update, and each server must miss once per item before it is warm, so the database sees up to 20 loads where a shared cache would cause one.",
    explanation:
      "Local caches trade agreement and memory for speed. Many systems use both: a tiny local cache with a very short expiry in front of a shared one.",
  },

  // ---------- load balancing ----------
  {
    id: "load-balancing-1",
    topic: "load-balancing",
    difficulty: 1,
    kind: "choice",
    prompt: "What does a load balancer's health check let it do?",
    choices: [
      "Stop sending traffic to servers that are failing",
      "Encrypt traffic between servers",
      "Compress responses",
      "Store user sessions",
    ],
    answer: 0,
    explanation:
      "The balancer probes each backend on a schedule. When a backend stops answering correctly, it is taken out of rotation until it recovers.",
  },
  {
    id: "load-balancing-2",
    topic: "load-balancing",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Requests vary a lot in how long they take. Which balancing strategy usually spreads load more evenly than round robin?",
    choices: ["Least connections", "Round robin", "Sticky sessions", "DNS caching"],
    answer: 0,
    explanation:
      "Round robin ignores how busy each server is. Least connections sends the next request to the server with the fewest requests in flight, so slow requests do not pile up on one machine.",
  },
  {
    id: "load-balancing-3",
    topic: "load-balancing",
    difficulty: 2,
    kind: "choice",
    prompt: "What is the main downside of sticky sessions?",
    choices: [
      "Load can become uneven, and a server failure loses the sessions pinned to it",
      "They make HTTPS impossible",
      "They double database writes",
      "They only work with UDP",
    ],
    answer: 0,
    explanation:
      "Pinning a user to one server keeps in-memory state handy, but heavy users can overload a single machine, and if it dies those sessions go with it. Storing session state in a shared store avoids both problems.",
  },
  {
    id: "load-balancing-4",
    topic: "load-balancing",
    difficulty: 1,
    kind: "choice",
    prompt:
      "You run three identical stateless web servers behind a load balancer. One needs a security patch and a restart. How do you avoid downtime?",
    choices: [
      "Take it out of rotation, let its open requests finish, patch it, then add it back",
      "Restart all three together so they stay on the same version",
      "Patch it while it is still receiving new requests",
      "Point DNS at a maintenance page until the patch is done",
    ],
    answer: 0,
    explanation:
      "Draining a server means it gets no new requests while the ones in progress complete. The other two carry the traffic meanwhile. Repeating this one server at a time patches the whole group with no outage.",
  },
  {
    id: "load-balancing-5",
    topic: "load-balancing",
    difficulty: 1,
    kind: "choice",
    prompt:
      "You add a second web server, and users start getting logged out at random. Logins are kept in each server's memory. What is the best long-term fix?",
    choices: [
      "Keep session data in a store that both servers can read",
      "Ask users to log in again when it happens",
      "Make each server's memory larger",
      "Send all the traffic to the first server",
    ],
    answer: 0,
    explanation:
      "The second server has never heard of a session created on the first, so it treats the user as logged out. With a shared session store, any server can handle any request, and you can add or remove servers freely.",
  },
  {
    id: "load-balancing-6",
    topic: "load-balancing",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You want requests for /images to go to one group of servers and requests for /checkout to go to another. What does the load balancer need to be able to do?",
    choices: [
      "Read the HTTP request, which means working at layer 7",
      "Forward TCP connections without looking inside them",
      "Run on the same machine as the web servers",
      "Give every client a fixed server based on its IP address",
    ],
    answer: 0,
    explanation:
      "The path is part of the HTTP request, so the balancer has to understand HTTP to route on it. A layer 4 balancer sees only addresses and ports. It is simpler and does less work per connection, but it cannot tell the two paths apart.",
  },
  {
    id: "load-balancing-7",
    topic: "load-balancing",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Your health check endpoint also tests the shared database. The database has a 20-second hiccup, and every web server fails its check at once. What is the likely outcome?",
    choices: [
      "The balancer pulls every server, so even pages that need no database go down",
      "The balancer sends the traffic to the database instead",
      "Only the servers with open database connections are removed",
      "Nothing changes, because health checks do not affect routing",
    ],
    answer: 0,
    explanation:
      "A check on a shared dependency fails everywhere at the same time, which turns a partial problem into a full outage. Checks used for routing should mostly ask whether this one server can do its own job. Some balancers also ignore health results when all servers fail.",
  },
  {
    id: "load-balancing-8",
    topic: "load-balancing",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Several independent load balancers each see only their own share of traffic. Each one picks two random servers and sends the request to the less busy of the two. Why is this often better than each one picking the server it thinks is least busy overall?",
    choices: [
      "It avoids every balancer rushing to the same server on stale information",
      "It guarantees that all servers have exactly equal load",
      "It removes the need for health checks",
      "It always sends a given user to the same server",
    ],
    answer: 0,
    explanation:
      "Load numbers are slightly out of date, so if everyone chases the single least busy server, that server gets flooded. Comparing two random servers still steers away from busy ones, while the randomness spreads the balancers' choices out.",
  },
  {
    id: "load-balancing-9",
    topic: "load-balancing",
    difficulty: 2,
    kind: "short",
    prompt:
      "All your traffic goes through a single load balancer. Explain the risk and describe how you would remove it.",
    keyPoints: [
      "The balancer is a single point of failure",
      "Run at least two balancers",
      "Move traffic over automatically, for example with a floating IP, DNS or anycast",
      "The spare must have enough capacity for the full load",
    ],
    sampleAnswer:
      "If the one balancer dies, the site is down even though every web server is healthy. I would run two balancers that watch each other and share a floating IP address, so the standby takes over the address within seconds. Each one must be able to carry all of the traffic alone.",
    explanation:
      "Adding servers behind a balancer does not help if the balancer itself is alone. The layer in front needs its own redundancy and its own tested failover.",
  },
  {
    id: "load-balancing-10",
    topic: "load-balancing",
    difficulty: 3,
    kind: "short",
    prompt:
      "You add a brand-new server to a busy pool that uses least connections, and it falls over within a minute. Explain why, and suggest a fix.",
    keyPoints: [
      "A new server has the fewest connections, so it gets a flood of new requests",
      "It is cold: empty caches, unopened connection pools or code that is not warmed up",
      "Use slow start, raising its share of traffic gradually",
      "Warm it up before it is marked healthy",
    ],
    sampleAnswer:
      "The new server has zero connections, so the balancer sends it nearly every new request until it catches up. It is also at its slowest then, with empty caches and no open database connections. Slow start fixes this by growing its share over a few minutes, and a warm-up step before the health check passes helps too.",
    explanation:
      "Least connections assumes servers with the same connection count are equally able to take more work. A cold server breaks that assumption.",
  },

  // ---------- databases ----------
  {
    id: "databases-1",
    topic: "databases",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A query filters orders by customer_id and is slow on a table with 50 million rows. What is the first thing to check?",
    choices: [
      "Whether there is an index on customer_id",
      "Whether the table has a primary key named id",
      "Whether the database uses SSDs",
      "Whether the column is a string",
    ],
    answer: 0,
    explanation:
      "Without an index the database scans every row. An index on the filtered column lets it jump straight to the matching rows.",
  },
  {
    id: "databases-2",
    topic: "databases",
    difficulty: 2,
    kind: "choice",
    prompt: "What is the cost of adding many indexes to a table?",
    choices: [
      "Writes get slower and storage grows, because every index must be updated",
      "Reads always get slower",
      "The table can no longer have a primary key",
      "Transactions stop working",
    ],
    answer: 0,
    explanation:
      "Each insert, update or delete has to maintain every index on the table. Indexes speed up reads but cost write time and disk space, so add the ones your queries actually use.",
  },
  {
    id: "databases-3",
    topic: "databases",
    difficulty: 2,
    kind: "short",
    prompt:
      "When would you pick a relational database over a document store for a new service? Give two reasons.",
    keyPoints: [
      "Data has clear relationships that need joins",
      "Need multi-row transactions with strong guarantees",
      "Schema is stable and benefits from constraints",
      "Ad hoc queries and reporting across entities",
    ],
    sampleAnswer:
      "Pick relational when the data is highly connected, like orders, customers and payments that you query together with joins, and when you need transactions that update several rows atomically, such as moving money between accounts.",
    explanation:
      "Relational databases shine with structured, related data and strong transactional guarantees. Document stores fit data that is read and written as one self-contained unit with a flexible shape.",
  },
  {
    id: "databases-4",
    topic: "databases",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Moving money between two accounts takes one update to subtract and another to add. Why put both in one transaction?",
    choices: [
      "So that either both changes happen or neither does",
      "So that the two updates run on different machines",
      "So that the updates can skip the accounts table's constraints",
      "So that other users can see the money halfway through",
    ],
    answer: 0,
    explanation:
      "If the process dies between the two updates, money would vanish. A transaction makes them a single unit: it commits as a whole or is rolled back as a whole.",
  },
  {
    id: "databases-5",
    topic: "databases",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A page lists 50 blog posts and runs one more query per post to fetch its author. What is the usual fix?",
    choices: [
      "Fetch all the authors in one query, with a join or a list of ids",
      "Run the 51 queries on a faster network",
      "Store the page in a transaction",
      "Add an index on the post's title",
    ],
    answer: 0,
    explanation:
      "This is the N+1 query problem: one query for the list, then one for each row. Every query costs a round trip, so 50 small ones add up. One join, or one lookup with all the author ids, replaces them.",
  },
  {
    id: "databases-6",
    topic: "databases",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A table has one index on (country, signup_date), in that order. Which query benefits from it the least?",
    choices: [
      "Users who signed up on a given date, in any country",
      "Users in Norway who signed up on a given date",
      "All users in Norway",
      "Users in Norway, sorted by signup date",
    ],
    answer: 0,
    explanation:
      "The index is sorted by country first, and by date only within each country. Without a country, matching dates are scattered through the whole index. The other three all start by narrowing to one country.",
  },
  {
    id: "databases-7",
    topic: "databases",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Two support agents open the same ticket. Both save, and the second save silently wipes out the first agent's change. Which approach catches this without holding a lock while they type?",
    choices: [
      "Store a version number and reject a save if the version has changed",
      "Read the ticket from a replica",
      "Wrap each agent's save in its own transaction with no other checks",
      "Add an index on the ticket id",
    ],
    answer: 0,
    explanation:
      "This is optimistic concurrency control. Each save says which version it was based on, and the update only applies if that is still current. The second agent gets a conflict to resolve instead of overwriting work without knowing.",
  },
  {
    id: "databases-8",
    topic: "databases",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Two transactions each read that two doctors are on call. Each then takes a different doctor off call, because one would remain. Both commit under snapshot isolation, and nobody is on call. What is this called?",
    choices: [
      "Write skew",
      "A dirty read",
      "A deadlock",
      "A lost update to a single row",
    ],
    answer: 0,
    explanation:
      "Each transaction made a decision from a snapshot that the other one was about to make untrue. They wrote different rows, so snapshot isolation saw no conflict. Serializable isolation or locking the rows you based the decision on prevents it.",
  },
  {
    id: "databases-9",
    topic: "databases",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Your app runs on 200 small instances, and each keeps a pool of 20 database connections. The database starts to struggle even though few queries are running. What should you try first?",
    choices: [
      "A shared connection pooler between the app and the database",
      "A larger pool in each app instance",
      "An index on every column",
      "A longer query timeout",
    ],
    answer: 0,
    explanation:
      "200 instances with 20 connections each can hold 4,000 connections, and in many databases each one costs memory and scheduling work even when idle. A pooler lets many app connections share a much smaller number of real ones. Smaller per-instance pools help too.",
  },
  {
    id: "databases-10",
    topic: "databases",
    difficulty: 2,
    kind: "short",
    prompt:
      "You need to rename a column on a live table without downtime, while old and new versions of your app run side by side. Outline the steps.",
    keyPoints: [
      "Add the new column and keep the old one",
      "Write to both columns",
      "Copy existing rows over in batches",
      "Switch reads to the new column",
      "Remove the old column only once nothing uses it",
    ],
    sampleAnswer:
      "Add the new column, then deploy code that writes both columns but still reads the old one. Copy old rows across in small batches. Deploy code that reads the new column, and once no running version touches the old one, stop writing it and drop it.",
    explanation:
      "A direct rename breaks whichever app version expects the other name. Expanding first and shrinking later means every step works with both the version before it and the version after it.",
  },

  // ---------- replication ----------
  {
    id: "replication-1",
    topic: "replication",
    difficulty: 1,
    kind: "choice",
    prompt:
      "With a primary database and read replicas, a user updates their bio and immediately reloads the page, but sees the old bio. Why?",
    choices: [
      "The read went to a replica that has not received the update yet",
      "The write failed silently",
      "The browser cached the request body",
      "Replicas reject updates",
    ],
    answer: 0,
    explanation:
      "Asynchronous replication means replicas lag behind the primary for a short time. A common fix is read-your-writes: route a user's reads to the primary for a short time after they write.",
  },
  {
    id: "replication-2",
    topic: "replication",
    difficulty: 2,
    kind: "choice",
    prompt: "What does synchronous replication give you that asynchronous replication does not?",
    choices: [
      "A confirmed write already exists on the replica, so a primary crash loses nothing acknowledged",
      "Faster writes",
      "No need for a primary",
      "Unlimited write throughput",
    ],
    answer: 0,
    explanation:
      "Synchronous replication waits for the replica before confirming a write, which protects acknowledged data. The price is higher write latency, and writes stall if the replica is unreachable.",
  },
  {
    id: "replication-3",
    topic: "replication",
    difficulty: 3,
    kind: "choice",
    prompt:
      "In a leaderless system with 5 replicas, you write to W nodes and read from R nodes. Which setting guarantees a read overlaps the latest write?",
    choices: ["W = 3, R = 3", "W = 2, R = 2", "W = 1, R = 3", "W = 1, R = 1"],
    answer: 0,
    explanation:
      "When W + R is greater than N, every read set shares at least one node with every write set. With N = 5, W = 3 and R = 3 gives 6, which is enough; the others do not overlap for certain.",
  },
  {
    id: "replication-4",
    topic: "replication",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Why can read replicas not fix a database that is overloaded by writes?",
    choices: [
      "Every replica has to apply every write as well",
      "Replicas cannot store the same tables as the primary",
      "Replicas refuse connections while the primary is busy",
      "Reads and writes always use the same network cable",
    ],
    answer: 0,
    explanation:
      "Replication copies the full stream of changes to each replica, so adding one spreads out reads but not writes. To split the write load you need something like sharding, batching or fewer writes.",
  },
  {
    id: "replication-5",
    topic: "replication",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A teammate runs DELETE without a WHERE clause on the primary database. Why do the replicas not save you?",
    choices: [
      "They copy the delete too, usually within moments",
      "They only store indexes",
      "They stop working when the primary changes",
      "They keep every old version of each row forever",
    ],
    answer: 0,
    explanation:
      "Replication faithfully copies mistakes along with everything else. Undoing a bad change needs backups, ideally with point-in-time recovery. Replication protects against losing a machine, not against a bad command.",
  },
  {
    id: "replication-6",
    topic: "replication",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Your primary fails and you promote an asynchronous replica that was 4 seconds behind. What should you expect?",
    choices: [
      "Up to about 4 seconds of confirmed writes may be missing",
      "No loss, because replicas are exact copies",
      "All writes from the past day are lost",
      "Reads fail until the old primary comes back",
    ],
    answer: 0,
    explanation:
      "An asynchronous primary confirms writes before the replica has them. Whatever had not been copied when the primary died is not on the new primary. That gap is the data loss you accept in return for faster writes.",
  },
  {
    id: "replication-7",
    topic: "replication",
    difficulty: 3,
    kind: "choice",
    prompt:
      "A network fault separates the primary from its replicas. The replicas elect a new primary, but the old one is still running and taking writes. What best prevents the two histories from diverging?",
    choices: [
      "A primary that cannot reach a majority must stop accepting writes",
      "Let both take writes and keep whichever has more rows",
      "Give the old primary a faster disk",
      "Send reads to both and compare the answers",
    ],
    answer: 0,
    explanation:
      "This is split brain. If a leader needs a majority to stay leader, at most one side of the split can have one. Systems often add fencing as well, so that storage rejects requests from an outdated leader.",
  },
  {
    id: "replication-8",
    topic: "replication",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A user refreshes a comment thread twice. The first load shows a new comment and the second does not. Reads are spread at random over replicas. What is the simplest fix?",
    choices: [
      "Send each user's reads to the same replica",
      "Add more replicas to the random pool",
      "Hide comments that are newer than a day",
      "Have the browser refresh a third time",
    ],
    answer: 0,
    explanation:
      "The second read hit a replica that was further behind, so time seemed to run backwards. Keeping a user on one replica means they only see it move forward. If that replica fails they may still see one jump when they are moved.",
  },
  {
    id: "replication-9",
    topic: "replication",
    difficulty: 2,
    kind: "short",
    prompt:
      "Users complain that right after they save settings, the page sometimes shows the old values. Reads go to replicas. Give two ways to fix this and a drawback of one.",
    keyPoints: [
      "Read from the primary for a short time after a user writes",
      "Remember the write's log position and use a replica that has caught up to it",
      "Show the saved values from the write response instead of reading again",
      "Drawback: extra load on the primary, or waiting for a replica, or more tracking",
    ],
    sampleAnswer:
      "After a save, send that user's reads to the primary for a few seconds. This is simple but adds read load to the primary. Or keep the log position of the user's last write and only read from a replica that has reached it, which spreads the load but needs tracking.",
    explanation:
      "The user needs to see their own writes, and other people can lag behind. Solving it for just the person who wrote is far cheaper than making every replica synchronous.",
  },
  {
    id: "replication-10",
    topic: "replication",
    difficulty: 3,
    kind: "short",
    prompt:
      "You are asked to accept writes in both Europe and the US, with each region copying to the other. What do you gain, and what new problem must you solve? Give one way to handle it.",
    keyPoints: [
      "Lower write latency for users near each region",
      "Writes can continue in one region if the other is unreachable",
      "The same record can be changed in both places at once, causing conflicts",
      "Handle conflicts by giving each record a home region, merging, or a clear rule for which write wins",
    ],
    sampleAnswer:
      "Users write to a nearby region, so saves are quick, and one region can keep working if the other is cut off. The cost is conflicts, since both sides can edit the same record before they sync. I would give each user a home region that takes all writes to their data, so most conflicts cannot happen.",
    explanation:
      "Multi-leader replication swaps a latency problem for a conflict problem. Avoiding conflicts by assigning ownership is usually easier than merging them afterwards.",
  },

  // ---------- partitioning ----------
  {
    id: "partitioning-1",
    topic: "partitioning",
    difficulty: 1,
    kind: "choice",
    prompt: "Why would you shard a database?",
    choices: [
      "The data or write load is too large for one machine",
      "To make every query faster automatically",
      "To avoid needing backups",
      "To remove the need for indexes",
    ],
    answer: 0,
    explanation:
      "Sharding splits data across machines so each holds part of it. It adds capacity for storage and writes, but queries that span shards get harder.",
  },
  {
    id: "partitioning-2",
    topic: "partitioning",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You shard a chat app by the first letter of the username. What problem is likely?",
    choices: [
      "Hot shards, because letters are not evenly common",
      "Messages arrive out of order everywhere",
      "Usernames can no longer be unique",
      "Indexes stop working",
    ],
    answer: 0,
    explanation:
      "Some letters are far more common than others, so a few shards get most of the data and traffic. Hashing the key spreads it more evenly.",
  },
  {
    id: "partitioning-3",
    topic: "partitioning",
    difficulty: 2,
    kind: "choice",
    prompt: "What does consistent hashing improve when you add a node to a cluster?",
    choices: [
      "Only a small share of keys move instead of nearly all of them",
      "All keys stay on the same node forever",
      "Reads no longer need a network hop",
      "It removes the need for replication",
    ],
    answer: 0,
    explanation:
      "With plain hash mod N, changing N remaps almost every key. Consistent hashing places nodes and keys on a ring, so adding a node only takes over the keys between it and its neighbor.",
  },
  {
    id: "partitioning-4",
    topic: "partitioning",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Orders are sharded by customer id. Which request can be answered by a single shard?",
    choices: [
      "All orders for one customer",
      "The ten largest orders across all customers",
      "The number of orders placed today",
      "All orders that include a certain product",
    ],
    answer: 0,
    explanation:
      "The shard key decides which shard holds a row, so a query that names the customer goes to one place. The others say nothing about the customer, so every shard has to be asked and the answers combined.",
  },
  {
    id: "partitioning-5",
    topic: "partitioning",
    difficulty: 1,
    kind: "choice",
    prompt:
      "What is the difference between a replica and a shard?",
    choices: [
      "A replica is a copy of the data, and a shard is a different slice of it",
      "A replica holds only indexes, and a shard holds only rows",
      "A replica is always in another country, and a shard is always local",
      "There is none, since both are names for a backup",
    ],
    answer: 0,
    explanation:
      "Replicas hold the same data to survive failures and serve more reads. Shards each hold different data to fit more of it and share the writes. Large systems often do both, so each shard has its own replicas.",
  },
  {
    id: "partitioning-6",
    topic: "partitioning",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Sensor readings are range-partitioned by timestamp, with one partition per day. Which problem shows up first under heavy load?",
    choices: [
      "All new writes land on today's partition",
      "Reading a single day needs every partition",
      "Old data cannot be deleted",
      "Readings from two sensors cannot share a partition",
    ],
    answer: 0,
    explanation:
      "Readings arrive in time order, so the newest partition takes all of the writes while the others sit idle. Putting the sensor id first in the key spreads writes, at the cost of reading several partitions for one time range.",
  },
  {
    id: "partitioning-7",
    topic: "partitioning",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Posts are sharded by post id. One celebrity's post gets a huge number of like updates, and its shard is overloaded. Adding shards does not help. What does?",
    choices: [
      "Split that post's counter into several sub-counters and add them up on read",
      "Hash the post id with a stronger hash function",
      "Move to range partitioning on the post id",
      "Give the shard a second index on post id",
    ],
    answer: 0,
    explanation:
      "One key always lives on one shard, so no re-sharding or hashing can spread it. Splitting the counter turns one hot key into many keys that land on different shards. Reads then do a little more work to total them.",
  },
  {
    id: "partitioning-8",
    topic: "partitioning",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You start with hash(key) mod 4 on four shards and expect to grow. Which setup makes growth easiest?",
    choices: [
      "Create many more logical partitions than servers, and move whole partitions as you add servers",
      "Keep mod 4 and give each server a bigger disk forever",
      "Change to mod 5 when the fifth server arrives",
      "Pick a random shard for each write",
    ],
    answer: 0,
    explanation:
      "With, say, 1,000 fixed partitions, a key's partition never changes and only the map from partition to server does. A new server takes over a share of whole partitions. Changing the mod would move most keys, and random placement makes keys impossible to find directly.",
  },
  {
    id: "partitioning-9",
    topic: "partitioning",
    difficulty: 2,
    kind: "short",
    prompt:
      "You are picking a shard key for a team chat product where companies vary from 3 to 100,000 people. Compare sharding by company id with sharding by channel id.",
    keyPoints: [
      "Company id keeps a company's data together, so most queries hit one shard",
      "Company id can create hot shards for very large companies",
      "Channel id spreads large companies out more evenly",
      "Channel id makes company-wide queries, such as search, touch many shards",
    ],
    sampleAnswer:
      "Company id is simple, and almost every query stays on one shard, but a 100,000-person company could swamp its shard. Channel id spreads that load, but listing or searching across a company now has to ask many shards. I might use company id by default and split only the biggest companies further.",
    explanation:
      "A good shard key spreads load and matches the most common queries. These goals often pull against each other, so say which queries matter most before choosing.",
  },
  {
    id: "partitioning-10",
    topic: "partitioning",
    difficulty: 3,
    kind: "short",
    prompt:
      "Explain how you would move one busy shard to a new server while the app keeps reading and writing.",
    keyPoints: [
      "Copy a snapshot of the shard to the new server",
      "Stream the changes made since the snapshot until it catches up",
      "Check that the two copies match",
      "Switch routing to the new server, with a brief write pause or fencing",
      "Keep the old copy for a while in case you need to go back",
    ],
    sampleAnswer:
      "Take a snapshot and load it on the new server, then stream the changes that happened since so it catches up. Compare the two copies. Pause writes for a moment, let the last changes drain, switch the routing entry, and resume. Keep the old copy until you trust the new one.",
    explanation:
      "The copy takes a long time but can run in the background. Only the switch needs care, because two servers must never both accept writes for the same shard.",
  },

  // ---------- consistency ----------
  {
    id: "consistency-1",
    topic: "consistency",
    difficulty: 2,
    kind: "choice",
    prompt:
      "During a network partition, a system keeps answering every request but some answers may be stale. Under CAP, what did it choose?",
    choices: ["Availability over consistency", "Consistency over availability", "Both", "Neither"],
    answer: 0,
    explanation:
      "When the network splits, a system must either refuse some requests to stay consistent or keep serving and risk stale data. Serving everything means it favored availability.",
  },
  {
    id: "consistency-2",
    topic: "consistency",
    difficulty: 2,
    kind: "short",
    prompt:
      "Give one feature where eventual consistency is fine and one where it is not. Explain the difference.",
    keyPoints: [
      "Fine: like counts, view counts, feeds, recommendations",
      "Not fine: account balances, inventory at checkout, unique usernames",
      "Difference is the cost of a briefly wrong answer",
    ],
    sampleAnswer:
      "A post's like count can be a few seconds behind and nobody is hurt. A bank balance cannot, because two withdrawals reading a stale balance could overdraw the account. The difference is whether a brief wrong answer causes real harm.",
    explanation:
      "Choose the consistency model per feature. Strong consistency costs latency and availability, so spend it where a stale read would break a rule or lose money.",
  },
  {
    id: "consistency-3",
    topic: "consistency",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Two users edit the same document field on different replicas at the same time. Which approach can lose one edit without telling anyone?",
    choices: [
      "Last write wins by timestamp",
      "Keeping both versions and asking the user to merge",
      "Using a CRDT designed for that data type",
      "Routing all writes for the document to one leader",
    ],
    answer: 0,
    explanation:
      "Last write wins quietly discards the losing edit, and clock skew can even pick the older one. The other options either keep both edits, merge them safely, or prevent the conflict.",
  },

  // ---------- messaging ----------
  {
    id: "messaging-1",
    topic: "messaging",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Sign-ups trigger a welcome email that sometimes takes 3 seconds to send. How do you keep sign-up fast?",
    choices: [
      "Put an email job on a queue and let a worker send it",
      "Send the email before creating the account",
      "Retry the email in a loop inside the request",
      "Skip the email",
    ],
    answer: 0,
    explanation:
      "A queue lets the request finish right away while a background worker does the slow work. It also lets you retry failures without the user waiting.",
  },
  {
    id: "messaging-2",
    topic: "messaging",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Your queue delivers messages at least once. What must the consumer do to avoid charging a customer twice?",
    choices: [
      "Make processing idempotent, for example by recording each message id it has handled",
      "Acknowledge before processing",
      "Use a bigger queue",
      "Process messages in random order",
    ],
    answer: 0,
    explanation:
      "At-least-once delivery means duplicates will happen. Checking a processed-id table, or using an idempotency key with the payment provider, turns a duplicate into a no-op.",
  },
  {
    id: "messaging-3",
    topic: "messaging",
    difficulty: 2,
    kind: "choice",
    prompt: "What is a dead-letter queue for?",
    choices: [
      "Holding messages that keep failing so they stop blocking the main queue",
      "Storing deleted user accounts",
      "Speeding up message delivery",
      "Encrypting messages at rest",
    ],
    answer: 0,
    explanation:
      "After a message fails a set number of times, it moves to a separate queue where someone can inspect it. The main queue keeps flowing instead of retrying a broken message forever.",
  },

  // ---------- api design ----------
  {
    id: "api-design-1",
    topic: "api-design",
    difficulty: 1,
    kind: "choice",
    prompt: "An endpoint returns a user's entire order history in one response. What should you add first?",
    choices: ["Pagination", "A second database", "WebSockets", "A larger timeout"],
    answer: 0,
    explanation:
      "Unbounded lists grow until responses are slow and huge. Pagination returns a page at a time, and cursor-based pages stay stable while new orders arrive.",
  },
  {
    id: "api-design-2",
    topic: "api-design",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A mobile client retries a 'create payment' request after a timeout. How does the API avoid creating two payments?",
    choices: [
      "The client sends an idempotency key, and the server returns the first result for repeats",
      "The server rejects all retries",
      "The client waits longer before retrying",
      "Use GET instead of POST",
    ],
    answer: 0,
    explanation:
      "The client cannot know whether the first request succeeded. An idempotency key lets the server spot the repeat and send back the original result instead of acting twice.",
  },
  {
    id: "api-design-3",
    topic: "api-design",
    difficulty: 2,
    kind: "choice",
    prompt: "Which rate-limiting algorithm allows short bursts while holding a steady average rate?",
    choices: ["Token bucket", "Fixed window with no burst allowance", "Blocking all clients over 1 request", "Round robin"],
    answer: 0,
    explanation:
      "A token bucket refills at a steady rate and can hold a limited number of tokens. A client can spend saved tokens in a burst, but over time cannot exceed the refill rate.",
  },

  // ---------- reliability ----------
  {
    id: "reliability-1",
    topic: "reliability",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A downstream service is failing and every call waits 30 seconds to time out, tying up your threads. Which pattern helps most?",
    choices: [
      "A circuit breaker that fails fast after repeated errors",
      "Retrying each call five times right away",
      "Raising the timeout to 60 seconds",
      "Adding more logging",
    ],
    answer: 0,
    explanation:
      "A circuit breaker notices repeated failures and stops calling the broken service for a while, returning an error or fallback immediately. It protects your own capacity and gives the other service room to recover.",
  },
  {
    id: "reliability-2",
    topic: "reliability",
    difficulty: 2,
    kind: "choice",
    prompt: "Why add random jitter to retry backoff?",
    choices: [
      "So many clients do not retry at the same instant and overload the server again",
      "To make retries faster",
      "To encrypt retry traffic",
      "To guarantee every retry succeeds",
    ],
    answer: 0,
    explanation:
      "If every client backs off by the same amount, they all come back together in waves. Jitter spreads retries out so the recovering service sees a smoother load.",
  },
  {
    id: "reliability-3",
    topic: "reliability",
    difficulty: 3,
    kind: "short",
    prompt:
      "Your service must stay up if one data center goes offline. Describe the main pieces you would put in place.",
    keyPoints: [
      "Run the service in at least two regions or zones",
      "Replicate data across them",
      "Health checks and automatic traffic failover",
      "Practice failover and know the data loss and recovery time targets",
    ],
    sampleAnswer:
      "Run copies of the service in two or more data centers, replicate the database between them, and put health-checked routing in front so traffic moves away from a failed site. Decide how much data loss is acceptable, pick sync or async replication to match, and test failover regularly.",
    explanation:
      "Redundancy only helps if traffic and data can actually move. Interviewers look for replication, automated failover, clear recovery targets, and regular testing.",
  },

  // ---------- estimation ----------
  {
    id: "estimation-1",
    topic: "estimation",
    difficulty: 1,
    kind: "choice",
    prompt: "About how many seconds are in a day, rounded for quick math?",
    choices: ["About 100,000", "About 10,000", "About 1,000,000", "About 3,600"],
    answer: 0,
    explanation:
      "A day has 86,400 seconds. Rounding to 100,000 makes requests-per-second estimates quick: 10 million requests a day is roughly 100 per second.",
  },
  {
    id: "estimation-2",
    topic: "estimation",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A service gets 50 million requests a day, and peak traffic is about 3 times the average. Roughly what peak rate should you plan for?",
    choices: ["About 1,500 requests per second", "About 150 per second", "About 15,000 per second", "About 50 per second"],
    answer: 0,
    explanation:
      "50 million divided by about 100,000 seconds is about 500 per second on average. Three times that gives roughly 1,500 per second at peak.",
  },
  {
    id: "estimation-3",
    topic: "estimation",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Users upload 2 million photos a day, averaging 500 KB each. About how much new storage is that per day?",
    choices: ["About 1 TB", "About 100 GB", "About 10 TB", "About 1 GB"],
    answer: 0,
    explanation:
      "2 million times 500 KB is 1 billion KB, which is about 1 TB. Remember to multiply by your replication factor and any resized copies you store.",
  },

  // ---------- networking ----------
  {
    id: "networking-1",
    topic: "networking",
    difficulty: 1,
    kind: "choice",
    prompt: "What is the main benefit of serving images through a CDN?",
    choices: [
      "Files come from a server near the user, which cuts latency and load on your origin",
      "Images become smaller automatically in every case",
      "It replaces your database",
      "It removes the need for HTTPS",
    ],
    answer: 0,
    explanation:
      "A CDN keeps copies of static files at edge locations around the world. Users download from a nearby edge instead of your origin, which is faster and spares your servers.",
  },
  {
    id: "networking-2",
    topic: "networking",
    difficulty: 2,
    kind: "choice",
    prompt: "A chat app needs the server to push new messages to clients instantly. Which is the usual choice?",
    choices: ["WebSockets", "Polling every 10 minutes", "Email", "A nightly batch job"],
    answer: 0,
    explanation:
      "WebSockets keep a two-way connection open, so the server can send a message the moment it arrives. Server-sent events are an option for one-way pushes.",
  },

  // ---------- storage ----------
  {
    id: "storage-1",
    topic: "storage",
    difficulty: 1,
    kind: "choice",
    prompt: "Where should a video-sharing app store the video files themselves?",
    choices: [
      "Object storage, with the database holding metadata and the file's location",
      "A text column in the main relational table",
      "In each web server's local memory",
      "In the cache only",
    ],
    answer: 0,
    explanation:
      "Object storage is built for large files: cheap, durable and easy to serve through a CDN. The database keeps small searchable metadata that points to each object.",
  },
  {
    id: "storage-2",
    topic: "storage",
    difficulty: 2,
    kind: "choice",
    prompt: "Why do many systems write to an append-only log before applying changes?",
    choices: [
      "Sequential appends are fast and the log lets the system recover after a crash",
      "Logs use no disk space",
      "It removes the need for indexes",
      "It makes reads skip the disk",
    ],
    answer: 0,
    explanation:
      "Appending to the end of a file is one of the fastest disk operations. If the process crashes mid-update, replaying the log restores the changes that were confirmed.",
  },
];
