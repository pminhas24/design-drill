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
      "Write-back: change the cache, and save to the database once an hour",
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
      "You cache product prices with a 10-minute TTL. A price drops for a flash sale, but some users still see the old price. Name two ways to shrink that window or limit the harm it does.",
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
      "Bots keep requesting the same few thousand product ids, none of which exist. Each request misses the cache and queries the database. What is a cheap fix?",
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
      "Restart a server that has stopped answering",
      "Add servers when the traffic grows",
      "Send each user to the server that is nearest",
    ],
    answer: 0,
    explanation:
      "The balancer probes each backend on a schedule. When a backend stops answering correctly, it is taken out of rotation until it recovers. Restarting it or adding more is the job of other tools, such as autoscaling.",
  },
  {
    id: "load-balancing-2",
    topic: "load-balancing",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Requests vary a lot in how long they take. Which balancing strategy usually spreads load more evenly than round robin?",
    choices: ["Least connections", "Picking a server by hashing the client's IP address", "Sticky sessions", "DNS caching"],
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
      "Every server has to hold the sessions of all users",
      "Users are signed out each time a server is added",
      "Each request waits while the balancer asks every server",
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
      "Restart all three together at a quiet hour, so that they always stay on exactly the same version",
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
      "Give each server enough memory to hold every user's session at once",
      "Send all the traffic to the first server",
    ],
    answer: 0,
    explanation:
      "The second server has never heard of a session created on the first server, so it treats the user as logged out. With a shared session store, any server can handle any request, and you can add or remove servers freely.",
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
      "Your health check endpoint also tests the shared database. The database has a 20-second hiccup, and every web server fails its check at once. This balancer never sends traffic to a server that is failing. What is the likely outcome?",
    choices: [
      "The balancer pulls every server, so even pages that need no database go down",
      "The balancer sends the traffic to the database instead",
      "Only the servers that happen to have open database connections at that moment are removed",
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
      "It guarantees that every server has exactly the same number of requests at all times",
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
      "Reads have to go through every index before they find a row",
      "The rows are sorted again on disk each time an index is added",
      "Only one transaction at a time can use the table",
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
      "A page lists 50 support tickets and runs one more query per ticket to fetch its customer. What is the usual fix?",
    choices: [
      "Fetch all the customers in one query, with a join or a list of ids",
      "Run the 51 queries at the same time from a larger group of app servers",
      "Store the page in a transaction",
      "Add an index on the ticket's title",
    ],
    answer: 0,
    explanation:
      "This is the N+1 query problem: one query for the list, then one for each row. Every query costs a round trip, so 50 small ones add up. One join, or one lookup with all the customer ids, replaces them.",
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
      "A project may spend at most $1,000 in total. Its travel and equipment budgets are separate rows, each at $400. Two transactions each read both rows, see $800, and add $150 to a different row. Both commit under snapshot isolation, and the total is now $1,100. What is this called?",
    choices: [
      "Write skew",
      "A dirty read",
      "A deadlock",
      "A lost update to a single row",
    ],
    answer: 0,
    explanation:
      "Each transaction made a decision from a snapshot that the other one was about to make untrue. They wrote different rows, so snapshot isolation saw no conflict. Serializable isolation, or locking both rows before deciding, prevents it.",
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
      "A larger pool in each app instance, so that no request waits for a connection",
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
      "Once every running version writes both, copy existing rows over in batches",
      "Switch reads to the new column",
      "Remove the old column only once nothing uses it",
    ],
    sampleAnswer:
      "Add the new column, then deploy code that writes both columns but still reads the old one. Once every instance does that, copy old rows across in small batches. Deploy code that reads the new column. Once every running version does, deploy code that stops writing the old one, and drop it only after that has fully rolled out.",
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
      "Faster writes, as two machines share the work of each one",
      "Writes on any machine, as all of them are equal",
      "Writes that go on even when the replica is unreachable",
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
      "Each replica holds only a part of the tables",
      "Replicas refuse connections while the primary is busy",
      "Writes go to the replicas first and then to the primary",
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
      "They hold only the rows that were read lately",
      "They refuse reads until the primary has its rows back",
      "They keep the rows, but can never become the primary",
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
      "Reads and writes both fail until the old primary comes back online",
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
      "Let both take writes, and have the old primary copy its rows over at the end of each day",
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
      "A customer reloads a parcel tracking page. The first load says \"delivered\" and the next says \"out for delivery\". Each read goes to a randomly chosen replica. What is the simplest fix?",
    choices: [
      "Send each customer's reads to the same replica",
      "Add more replicas to the random pool",
      "Hide any status that is less than a day old",
      "Have the browser reload the page a third time",
    ],
    answer: 0,
    explanation:
      "The second read landed on a replica that had not received the latest status yet. One replica applies changes in order, so a customer who stays on it will not see a status undone. If that replica fails, the customer may still see one step back when they are moved to another.",
  },
  {
    id: "replication-9",
    topic: "replication",
    difficulty: 2,
    kind: "short",
    prompt:
      "One read replica is normally under a second behind the primary, but it is now ten minutes behind. Give two likely causes, and say what the app should do with that replica in the meantime.",
    keyPoints: [
      "Long or heavy queries on the replica are slowing down or blocking the changes it has to apply",
      "A burst of writes or one very large transaction on the primary",
      "The replica has weaker hardware or a slow network link",
      "Stop sending it reads that need fresh data until it catches up",
      "Measure lag and alert on it",
    ],
    sampleAnswer:
      "A long report running on the replica could be holding back the changes it needs to apply, or a bulk update on the primary could have produced more changes than it can keep up with. I would take it out of the read pool until the lag is small again, after checking that the other replicas can carry its reads. I would also alert on lag so we hear about it sooner.",
    explanation:
      "A replica has to apply changes at least as fast as the primary makes them, while also serving its own queries. Growing lag means it is losing that race, so removing work from it helps it recover.",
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
      "To have a full copy ready when a machine fails",
      "To make transactions across many customers simpler",
    ],
    answer: 0,
    explanation:
      "Sharding splits data across machines so each holds part of it. It adds capacity for storage and writes, but queries and transactions that span shards get harder. Full copies are what replicas are for.",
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
      "Each message has to be stored on every shard",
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
      "An orders table is range-partitioned by order number, and each new order gets the next number up. Which problem shows up first under heavy load?",
    choices: [
      "All new orders land on the last partition",
      "Looking up one order by its number needs every partition",
      "Order numbers can no longer be unique",
      "Two orders from one customer cannot share a partition",
    ],
    answer: 0,
    explanation:
      "New numbers are always the highest, so the partition at the end of the range handles every insert. Hashing the order number spreads inserts evenly. The cost is that reading a run of consecutive orders then means asking many partitions.",
  },
  {
    id: "partitioning-7",
    topic: "partitioning",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Votes in a live TV final are counted in one row per contestant, sharded by contestant id. One favorite gets a huge number of votes, and that shard is overloaded. Adding shards does not help. What does?",
    choices: [
      "Split that contestant's counter into several sub-counters and add them up on read",
      "Hash the contestant id with a stronger hash function",
      "Move to range partitioning on the contestant id",
      "Give the shard a second index on contestant id, so that each vote finds its row faster",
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
      "Change the formula to mod 5 when the fifth server arrives, and then to mod 6 for the sixth one after that",
      "Pick a random shard for each write",
    ],
    answer: 0,
    explanation:
      "With, say, 4,096 fixed partitions, a key's partition never changes and only the map from partition to server does. A new server takes over a share of whole partitions. Changing the mod would move most keys, and random placement makes keys impossible to find directly.",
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
      "Using a text CRDT that keeps the characters from both edits",
      "Routing all writes through one leader that rejects edits based on an old version",
    ],
    answer: 0,
    explanation:
      "Last write wins quietly discards the losing edit, and clock skew can even pick the older one. The other options keep both edits, merge them, or openly reject the outdated one.",
  },
  {
    id: "consistency-4",
    topic: "consistency",
    difficulty: 1,
    kind: "choice",
    prompt:
      "What does eventual consistency promise?",
    choices: [
      "If writes stop, all copies will come to hold the same value",
      "Every read returns the newest value",
      "All copies are updated at the same instant",
      "Writes are never lost, whatever combination of machines happens to fail",
    ],
    answer: 0,
    explanation:
      "It promises that copies converge, but not when, and not what you will read in the meantime. Any stronger need, such as seeing your own writes, has to be provided separately.",
  },
  {
    id: "consistency-5",
    topic: "consistency",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Two people try to book the last seat on a flight at the same moment, through different servers. The airline must never sell a seat twice. What does the system need to guarantee?",
    choices: [
      "The check for a free seat and the booking happen as one atomic step",
      "Both people see a success page, and one is refunded later",
      "Both servers show the same number of free seats when each page first loads",
      "The seat count is cached on each server",
    ],
    answer: 0,
    explanation:
      "If the check and the booking are separate, both servers can see one free seat and both can sell it. A transaction, a conditional update or a unique constraint on the seat makes the second attempt fail cleanly.",
  },
  {
    id: "consistency-6",
    topic: "consistency",
    difficulty: 2,
    kind: "choice",
    prompt:
      "In a comment thread, some users see a reply before the comment it answers. Which guarantee rules this out at the lowest cost?",
    choices: [
      "Causal consistency",
      "Eventual consistency",
      "Full serializability of all comments",
      "Last write wins",
    ],
    answer: 0,
    explanation:
      "The reply depends on the comment, and causal consistency makes sure effects are never seen before their causes. Unrelated comments can still arrive in any order. Serializability would also work, but it coordinates far more than this needs.",
  },
  {
    id: "consistency-7",
    topic: "consistency",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Why is it risky to order events from different servers by their wall-clock timestamps?",
    choices: [
      "Server clocks drift, so a later event can carry an earlier time",
      "Timestamps take up too much space in a log",
      "Wall-clock time only has a precision of one second",
      "Timestamps cannot be compared once they are stored",
    ],
    answer: 0,
    explanation:
      "Even synchronized clocks differ by some milliseconds, and they can jump when corrected. Two events that are close together can sort the wrong way round. Sequence numbers from one place, or logical clocks, give an order you can rely on.",
  },
  {
    id: "consistency-8",
    topic: "consistency",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Logical (Lamport) timestamps give event X the value 5 and event Y the value 9. The events are on different machines. What can you conclude?",
    choices: [
      "Y did not cause X, but X may or may not have led to Y",
      "X definitely caused Y",
      "X happened exactly 4 milliseconds before Y on a shared clock",
      "Both events happened at the same time",
    ],
    answer: 0,
    explanation:
      "If one event leads to another, its Lamport timestamp is always smaller. The reverse does not hold: a smaller number does not prove a link. Vector clocks carry enough information to tell related events from concurrent ones.",
  },
  {
    id: "consistency-9",
    topic: "consistency",
    difficulty: 3,
    kind: "choice",
    prompt:
      "A five-node cluster uses majority voting to agree on each write. How many nodes can fail while it still accepts writes?",
    choices: [
      "Two",
      "One",
      "Three",
      "Four",
    ],
    answer: 0,
    explanation:
      "A majority of five is three, so the cluster keeps working with three nodes alive. With only two left it must stop, because the missing three might be running as a majority of their own.",
  },
  {
    id: "consistency-10",
    topic: "consistency",
    difficulty: 3,
    kind: "short",
    prompt:
      "Workers take a lock with a 30-second expiry before they recount a shop's stock and save the totals to a database. One worker's virtual machine freezes for a minute in the middle, then carries on and saves. What can go wrong, and how do you guard against it?",
    keyPoints: [
      "The lock expires during the freeze and another worker takes it",
      "Both workers then believe they may write, so old totals can replace newer ones",
      "Use a fencing token, a number that goes up each time the lock is granted",
      "The database rejects writes that carry an older token",
    ],
    sampleAnswer:
      "During the freeze the lock expires, so a second worker takes it and saves newer totals. The first worker then carries on and replaces them with old ones. I would give out a higher number with each lock grant and save it next to the totals. The database then refuses a save whose number is lower than the one already stored.",
    explanation:
      "Checking the lock just before saving is not enough, because the freeze can happen between the check and the save. The database sees every save, so it is the right place for the final check.",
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
      "Give the email service a time limit of 3 seconds",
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
      "Run a single consumer, so that no two can take the same message",
      "Have the queue deliver the messages in strict order",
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
      "Holding urgent messages so that they are handled before the others",
      "Keeping a copy of every message so that the queue can be replayed",
      "Holding new messages for as long as no worker is running",
    ],
    answer: 0,
    explanation:
      "After a message fails a set number of times, it moves to a separate queue where someone can inspect it. The main queue keeps flowing instead of retrying a broken message forever.",
  },
  {
    id: "messaging-4",
    topic: "messaging",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Orders arrive at 500 per second for ten minutes at lunch, and your workers handle 300 per second. What does putting a queue in front of the workers give you?",
    choices: [
      "The extra orders wait in the queue and are worked off after the rush",
      "The workers become fast enough for 500 per second",
      "Orders above 300 per second are rejected, so the workers never fall behind at all",
      "Every order finishes within a second",
    ],
    answer: 0,
    explanation:
      "A queue absorbs a burst that is larger than you can process right now. It adds waiting time rather than capacity, so it only works if the average rate stays below what the workers can handle.",
  },
  {
    id: "messaging-5",
    topic: "messaging",
    difficulty: 1,
    kind: "choice",
    prompt:
      "When an order is placed, the billing, shipping and analytics teams each need to know. Which design makes it easiest to add a fourth team later?",
    choices: [
      "Publish an \"order placed\" event to a topic that each team subscribes to",
      "Have the order service call each team's API in turn",
      "Put one message on a queue that all three teams share",
      "Have each team read the order service's database every night",
    ],
    answer: 0,
    explanation:
      "With publish and subscribe, the order service sends one event and does not need to know who listens. On a shared work queue, each message goes to just one consumer, so the teams would take orders away from each other.",
  },
  {
    id: "messaging-6",
    topic: "messaging",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A worker takes a message, and the queue hides it from others for 30 seconds. Some jobs take 45 seconds. What happens to those jobs?",
    choices: [
      "The message reappears and a second worker starts the same job",
      "The queue stops the first worker after 30 seconds",
      "The message is deleted after 30 seconds",
      "The job is moved to a faster worker, which resumes it halfway",
    ],
    answer: 0,
    explanation:
      "The queue assumes that a worker which has not confirmed in time has died, so it hands the message out again. Set the hidden period longer than the slowest job or extend it while working. Keep the job idempotent anyway.",
  },
  {
    id: "messaging-7",
    topic: "messaging",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Events for each bank account must be processed in order, but you also want many consumers working in parallel. How do you set up a partitioned log?",
    choices: [
      "Use the account id as the partition key",
      "Send each event to a random partition",
      "Use a single partition with many consumers",
      "Use the event type as the partition key",
    ],
    answer: 0,
    explanation:
      "Order is kept within a partition, not across partitions. Keying by account puts all of one account's events in one partition, while different accounts spread over many. A single partition would keep order but allow only one active consumer in a group.",
  },
  {
    id: "messaging-8",
    topic: "messaging",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Your service saves an order to its database and then publishes an event. Sometimes it crashes in between, so the event is never sent. Which pattern fixes this?",
    choices: [
      "Write the event to an outbox table in the same transaction, and publish from there",
      "Publish the event first and save the order afterwards, so that a crash can only ever lose the order",
      "Wait one second between the two steps",
      "Publish the event twice each time",
    ],
    answer: 0,
    explanation:
      "The database and the message broker cannot share an ordinary transaction, so one can succeed without the other. With an outbox, the order and the event are saved together, and a separate process publishes and retries. Consumers may see duplicates, so they should be idempotent.",
  },
  {
    id: "messaging-9",
    topic: "messaging",
    difficulty: 2,
    kind: "short",
    prompt:
      "Your queue's backlog has been growing for an hour. What would you look at, and what could you do about it?",
    keyPoints: [
      "Compare the arrival rate with the processing rate",
      "Check for failing or slow consumers, including messages that are retried over and over",
      "Check whether something downstream, such as a database, is the bottleneck",
      "Add consumers if the downstream can take it",
      "Drop, delay or shed low-priority work",
    ],
    sampleAnswer:
      "First I would compare how fast messages arrive with how fast they are finished, to see whether it is a traffic spike or a slowdown. If consumers are slow, I would check for errors, retry loops and a slow database behind them. Adding consumers helps only if the database can take more; otherwise I would fix that first and delay low-priority messages.",
    explanation:
      "A growing backlog means work arrives faster than it is finished. Adding consumers without finding the bottleneck can push even more load on the part that is already failing.",
  },
  {
    id: "messaging-10",
    topic: "messaging",
    difficulty: 3,
    kind: "short",
    prompt:
      "Selling a sofa takes three separate services: one reserves the stock, one charges a deposit, and one books a delivery slot. How do you handle a sale where the deposit is charged but no delivery slot can be booked?",
    keyPoints: [
      "Run it as a saga, a series of local steps",
      "Give each step an undo action, such as refunding the deposit",
      "Save the progress so the process can resume after a crash",
      "Make steps and undo actions idempotent so they are safe to retry",
    ],
    sampleAnswer:
      "I would use a saga: reserve the sofa, charge the deposit, then book the delivery, saving the state after each step. If the booking fails for good, run the undo actions for the finished steps, which here means refunding the deposit and releasing the sofa. Each step and undo must be safe to retry, since a crash could happen at any point.",
    explanation:
      "Each service has its own database, so one ordinary transaction cannot cover all three steps. A saga accepts that the sale is briefly half done, and makes sure it ends either complete or cleanly undone.",
  },

  // ---------- api design ----------
  {
    id: "api-design-1",
    topic: "api-design",
    difficulty: 1,
    kind: "choice",
    prompt: "An endpoint returns a user's entire order history in one response. What should you add first?",
    choices: ["Pagination", "A cache in front of the endpoint", "Compression of the response", "A larger timeout"],
    answer: 0,
    explanation:
      "Unbounded lists grow until responses are slow and huge. Pagination returns a page at a time, and cursor-based pages stay stable while new orders arrive. Compression and caching make a huge response cheaper to send, but it goes on growing.",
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
  {
    id: "api-design-4",
    topic: "api-design",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A client asks for an order that does not exist. Which response is most useful?",
    choices: [
      "404 with a short error body",
      "200 with an empty body",
      "500 with a stack trace",
      "301 to the home page",
    ],
    answer: 0,
    explanation:
      "A 404 tells the client, and any tools in between, that the item was not found. A 200 makes it look like a success, and a 500 says the server broke, which can trigger pointless retries.",
  },
  {
    id: "api-design-5",
    topic: "api-design",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Which of these requests is safe to repeat without changing the final state any further?",
    choices: [
      "PUT /users/7/email with the new address",
      "POST /orders with a cart",
      "POST /accounts/7/withdraw with an amount",
      "POST /messages with some text",
    ],
    answer: 0,
    explanation:
      "Setting an email to a certain value gives the same result whether it runs once or five times. That is what idempotent means. Without extra protection, each repeat of the others creates another order, withdrawal or message.",
  },
  {
    id: "api-design-6",
    topic: "api-design",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A feed uses page numbers (page 2 means skip 20 and take 20). While a user scrolls, new posts keep appearing at the top. What does the user notice?",
    choices: [
      "Some posts from the previous page show up again",
      "The newest posts are deleted",
      "The pages load in a random order that changes on each scroll",
      "Every page after the first is empty",
    ],
    answer: 0,
    explanation:
      "New posts push the older ones down, so the items at the end of page 1 slide onto page 2. A cursor such as \"posts older than this one\" marks a fixed place in the list, so new posts do not move it.",
  },
  {
    id: "api-design-7",
    topic: "api-design",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You run a public API with many outside clients. Which change is safe to make without a new version?",
    choices: [
      "Adding a new optional field to a response",
      "Renaming a response field to something clearer",
      "Changing an id from a number to a string",
      "Making an optional request field required",
    ],
    answer: 0,
    explanation:
      "Clients are normally expected to ignore fields they do not know, and it helps to say so in your docs. Renaming, changing a type or adding a requirement breaks code that already works.",
  },
  {
    id: "api-design-8",
    topic: "api-design",
    difficulty: 3,
    kind: "choice",
    prompt:
      "An endpoint starts a video export that takes several minutes. What is a good shape for the API?",
    choices: [
      "Return 202 with a job id at once, and let the client check the job or get a callback",
      "Hold the connection open until the export is done",
      "Return 200 with an empty file at once, and email an engineer to finish the export by hand if it fails",
      "Ask the client to send the request again every second until it works",
    ],
    answer: 0,
    explanation:
      "Long-held requests hit timeouts in browsers, proxies and load balancers, and a dropped connection loses the result. Returning a job id separates starting the work from collecting the result. The client can then show progress and survive a reconnect.",
  },
  {
    id: "api-design-9",
    topic: "api-design",
    difficulty: 2,
    kind: "short",
    prompt:
      "You are adding rate limits to a public API. What would you limit by, and what should a client see when it goes over?",
    keyPoints: [
      "Limit by API key or account, with IP address as a fallback for anonymous calls",
      "Set tighter limits on expensive endpoints",
      "Return status 429",
      "Say when to retry, for example with a Retry-After header",
      "Document the limits or show what is left in the headers",
    ],
    sampleAnswer:
      "I would limit per API key, since many users can share one IP address, and use IP only for calls with no key. Expensive endpoints would have their own lower limit. A client over the limit gets a 429 with a Retry-After header, so it knows how long to wait.",
    explanation:
      "A limit should be fair and predictable. If the response does not say when to come back, clients tend to retry at once, which makes the overload worse.",
  },
  {
    id: "api-design-10",
    topic: "api-design",
    difficulty: 3,
    kind: "short",
    prompt:
      "A mobile home screen makes 12 API calls and is slow on poor networks. Suggest two ways to improve it and one tradeoff.",
    keyPoints: [
      "Add one endpoint that gathers everything the screen needs",
      "Let the client ask for exactly the fields it wants, as with GraphQL",
      "Load the important parts first and the rest later",
      "Cache responses on the device",
      "Tradeoff: tighter coupling to one screen, harder caching, or the slowest part delays everything",
    ],
    sampleAnswer:
      "I would add a home screen endpoint that collects the data on the server, where calls between services are fast, so the phone makes one round trip. I would also show cached content while fresh data loads. The tradeoff is that this endpoint is tied to one screen, and it needs to return partial results so one slow service does not hold up the page.",
    explanation:
      "On mobile networks the number of round trips often matters more than the amount of data. Moving the fan-out to the server swaps many slow trips for many fast ones.",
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
      "To bring the first retry forward for most clients",
      "To let the server tell a retry from a new request",
      "To make sure that no request is carried out twice",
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
  {
    id: "reliability-4",
    topic: "reliability",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A service must have no single point of failure. Which setup still has one?",
    choices: [
      "Four app servers that all use one database server",
      "Two app servers in different zones, each able to carry the full load",
      "A primary database with a standby that takes over automatically",
      "Two load balancers that share a floating IP address",
    ],
    answer: 0,
    explanation:
      "If the one database stops, all four app servers are useless. When you look for single points of failure, follow a request the whole way through and ask at each step what happens if this part disappears.",
  },
  {
    id: "reliability-5",
    topic: "reliability",
    difficulty: 1,
    kind: "choice",
    prompt:
      "You are about to release a risky change to 10 million users. Which rollout limits the damage if it is broken?",
    choices: [
      "Release it to 1 percent of users, watch the error rates, then expand",
      "Release it to everyone late at night",
      "Release it to everyone and read the support tickets the next day",
      "Release it to everyone, with a longer list of changes to save time",
    ],
    answer: 0,
    explanation:
      "A canary release exposes a small group first, so a bad change hurts few people and is quick to roll back. Releasing at night reduces the audience a little but still hits every active user at once.",
  },
  {
    id: "reliability-6",
    topic: "reliability",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A request passes through three services in a row, and each is up 99.9 percent of the time. Failures are independent. About how available is the whole path?",
    choices: [
      "99.7 percent",
      "99.9 percent",
      "99.99 percent",
      "97 percent",
    ],
    answer: 0,
    explanation:
      "Every service has to be up, so you multiply: 0.999 three times is about 0.997. Each dependency you must call takes a little off your own availability, which is why fallbacks and fewer hard dependencies help.",
  },
  {
    id: "reliability-7",
    topic: "reliability",
    difficulty: 2,
    kind: "choice",
    prompt:
      "The recommendations service behind your product page is down. What should the product page do?",
    choices: [
      "Show the page without recommendations, or with a generic list",
      "Show an error page until recommendations are back",
      "Keep retrying until recommendations load",
      "Send shoppers to the home page until all of the services are healthy again",
    ],
    answer: 0,
    explanation:
      "Recommendations are nice to have, but the product and the buy button are not. Degrading gracefully means a failure in an optional part costs you only that part.",
  },
  {
    id: "reliability-8",
    topic: "reliability",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Service A calls B, and B calls C. A and B each make up to 3 attempts at every call. C goes down completely. How many calls can one user request cause at C?",
    choices: [
      "9",
      "3",
      "6",
      "27",
    ],
    answer: 0,
    explanation:
      "A tries B up to 3 times, and for each of those B tries C up to 3 times, so 3 times 3 is 9. Retries multiply through the layers just when service C is weakest. Retrying at only one layer, or setting a retry budget, keeps this in check.",
  },
  {
    id: "reliability-9",
    topic: "reliability",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Your target is 99.9 percent of requests succeeding over 30 days. Ten days in, you have used 90 percent of the allowed failures. What does the error budget idea suggest?",
    choices: [
      "Slow down risky releases and put reliability work first until the budget recovers",
      "Lower the target to 99 percent for the rest of the month, so that the releases can carry on as planned",
      "Release faster, before the budget runs out",
      "Stop measuring until the 30 days are over",
    ],
    answer: 0,
    explanation:
      "The error budget is the amount of failure you have agreed to accept. While there is plenty left you can take risks, and when it is nearly gone you spend effort on stability. Moving the target when you miss it defeats the point.",
  },
  {
    id: "reliability-10",
    topic: "reliability",
    difficulty: 2,
    kind: "short",
    prompt:
      "What would you monitor on a checkout service, and which of those would you wake someone up for?",
    keyPoints: [
      "Request rate, error rate and latency, including slow percentiles such as p99",
      "How full key resources are, such as connections, queues or disks",
      "A business signal, such as completed orders per minute",
      "Page on things that hurt users, not on every internal cause",
      "Send less urgent signals to a dashboard or ticket",
    ],
    sampleAnswer:
      "I would track traffic, errors, p99 latency, resource use such as database connections, and completed orders per minute. I would page someone when the error rate or latency hurts shoppers, or when orders drop sharply. High CPU on one machine goes on a dashboard, because users may not notice it at all.",
    explanation:
      "Alerts on symptoms catch problems you did not predict and avoid waking people for nothing. The internal metrics then help to find the cause.",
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
  {
    id: "estimation-4",
    topic: "estimation",
    difficulty: 1,
    kind: "choice",
    prompt:
      "One server handles 400 requests per second. You expect a peak of 3,000 per second. What is the smallest number of servers that covers the peak, with no spare capacity?",
    choices: [
      "8",
      "4",
      "7",
      "12",
    ],
    answer: 0,
    explanation:
      "3,000 divided by 400 is 7.5, and you cannot run half a server, so round up to 8. In practice you would add more so the service survives losing a machine at peak.",
  },
  {
    id: "estimation-5",
    topic: "estimation",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Which of these usually takes the longest?",
    choices: [
      "A round trip between Europe and Australia",
      "Reading a value from main memory",
      "A random read from a local SSD",
      "A round trip within one data center",
    ],
    answer: 0,
    explanation:
      "Memory takes around a tenth of a microsecond, an SSD read around a tenth of a millisecond, and a trip within a data center is often under a millisecond. Crossing the world takes a few hundred milliseconds, because light in fiber can only go so fast.",
  },
  {
    id: "estimation-6",
    topic: "estimation",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A store has 400 million product records of about 1.5 KB each. You want to keep the most-read 5 percent in memory. About how much memory does that data need?",
    choices: [
      "About 30 GB",
      "About 3 GB",
      "About 300 GB",
      "About 600 GB",
    ],
    answer: 0,
    explanation:
      "5 percent of 400 million is 20 million records, and at 1.5 KB each that is 30 GB. Keeping everything would take 600 GB. Plan for more than the raw figure, because keys and bookkeeping take memory too.",
  },
  {
    id: "estimation-7",
    topic: "estimation",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A video stream needs 5 megabits per second. About how many viewers can a 10 gigabit per second link serve at most?",
    choices: [
      "2,000",
      "200",
      "20,000",
      "250",
    ],
    answer: 0,
    explanation:
      "10 gigabits is 10,000 megabits, and 10,000 divided by 5 is 2,000. Both numbers are in bits, so there is no factor of 8 here. Mixing up bits and bytes is the most common slip in bandwidth estimates.",
  },
  {
    id: "estimation-8",
    topic: "estimation",
    difficulty: 3,
    kind: "choice",
    prompt:
      "A service receives 200 requests per second, and each takes 250 milliseconds on average. How many requests are in progress at any moment, on average?",
    choices: [
      "50",
      "800",
      "200",
      "5",
    ],
    answer: 0,
    explanation:
      "Little's law says that work in progress equals arrival rate times time in the system: 200 times 0.25 is 50. If each request holds a thread or connection, this is a quick floor for how many you need. If the latency doubles, so does this number.",
  },
  {
    id: "estimation-9",
    topic: "estimation",
    difficulty: 2,
    kind: "short",
    prompt:
      "A city has 50,000 rental bikes, and each reports its location every 10 seconds. Estimate the storage needed to keep two years of reports. State your assumptions.",
    keyPoints: [
      "Assumes a size per report, such as 50 bytes",
      "Reports per bike per day: about 8,600",
      "Total: about 430 million a day, or roughly 315 billion in two years",
      "Storage: about 16 TB at 50 bytes each",
      "Mentions replicas, indexes or compression",
    ],
    sampleAnswer:
      "Assume 50 bytes for the bike id, time and position. One report every 10 seconds is about 8,600 a day per bike, so 50,000 bikes send about 430 million a day. Over 730 days that is about 315 billion reports. At 50 bytes each that is about 16 TB, or roughly 48 TB with three copies, plus indexes.",
    explanation:
      "The exact answer matters less than clear assumptions and steps that others can check. A different record size is fine as long as the arithmetic follows from it.",
  },
  {
    id: "estimation-10",
    topic: "estimation",
    difficulty: 3,
    kind: "short",
    prompt:
      "A photo app has 5 million daily users who each view 100 photos of 200 KB. Estimate the average outgoing bandwidth, then say how a CDN changes what your own servers send.",
    keyPoints: [
      "500 million photo views a day",
      "About 100 TB a day",
      "About 1 GB per second, or roughly 8 to 10 gigabits per second, on average",
      "Peak is a few times higher than the average",
      "With a CDN, your servers send only the cache misses",
    ],
    sampleAnswer:
      "5 million times 100 is 500 million views, and at 200 KB each that is 100 TB a day. Over about 100,000 seconds that is 1 GB per second, or around 8 gigabits, with peaks of perhaps three times that. If a CDN serves 95 percent of it, my servers send about 0.4 gigabits per second on average.",
    explanation:
      "Going from users to views to bytes to a rate per second keeps the estimate easy to follow. The CDN hit rate then matters more than any small error along the way.",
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
      "Your origin no longer has to store the images at all",
      "A changed image reaches every visitor at the same moment",
      "Each image is stored only once, which makes storage cheaper",
    ],
    answer: 0,
    explanation:
      "A CDN keeps copies of static files at edge locations around the world. Users download from a nearby edge instead of your origin, which is faster and spares your servers. The origin still keeps the originals.",
  },
  {
    id: "networking-2",
    topic: "networking",
    difficulty: 2,
    kind: "choice",
    prompt: "A chat app needs the server to push new messages to clients instantly. Which is the usual choice?",
    choices: ["WebSockets", "Polling once a minute", "A webhook to each phone", "A short cache time on the chat page"],
    answer: 0,
    explanation:
      "WebSockets keep a two-way connection open, so the server can send a message the moment it arrives. Server-sent events are an option for one-way pushes. A webhook needs an address that the server can call, and phones and browsers do not have one.",
  },
  {
    id: "networking-3",
    topic: "networking",
    difficulty: 1,
    kind: "choice",
    prompt:
      "What does DNS do when someone opens your site?",
    choices: [
      "Turns the site's name into an IP address the browser can connect to",
      "Encrypts the page while it travels",
      "Checks that the site's content has not been changed since the last visit",
      "Stores the site's cookies",
    ],
    answer: 0,
    explanation:
      "Computers connect to addresses, not names, so the browser looks the name up first. The answer is cached for a set time, which is why DNS changes take a while to reach everyone.",
  },
  {
    id: "networking-4",
    topic: "networking",
    difficulty: 1,
    kind: "choice",
    prompt:
      "A live voice call can tolerate a lost packet, but not a long delay. Why is UDP often used for it?",
    choices: [
      "UDP does not hold back newer data while a lost packet is sent again",
      "UDP guarantees that packets arrive in order",
      "UDP encrypts the audio by default",
      "UDP packets always travel faster through cables than TCP packets",
    ],
    answer: 0,
    explanation:
      "TCP delivers everything in order, so one lost packet makes the later ones wait. For live audio, a tiny gap is better than a pause. The app handles loss itself, for example by hiding the gap.",
  },
  {
    id: "networking-5",
    topic: "networking",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Your API's clients open a new HTTPS connection for every request. Users far from your servers see slow responses even though the server work is quick. What helps most?",
    choices: [
      "Reuse connections, so the setup round trips happen only once",
      "Add more CPU to the API servers",
      "Return the errors in a shorter format, with less text for clients to read",
      "Turn off the server's request logs",
    ],
    answer: 0,
    explanation:
      "A new HTTPS connection needs extra round trips for TCP and TLS before the request is even sent. Over a long distance each trip might take 200 milliseconds, so setup dominates. Keep-alive or HTTP/2 spreads that cost over many requests.",
  },
  {
    id: "networking-6",
    topic: "networking",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You deploy a new app.js, but some visitors still get the old one from the CDN. Which approach avoids this on every future deploy?",
    choices: [
      "Put a content hash in the file name, and point the page at the new name",
      "Ask visitors to clear their browser cache",
      "Turn off the CDN on days you deploy",
      "Give the file the longest cache time you can and keep its name",
    ],
    answer: 0,
    explanation:
      "If the name changes when the content does, an old cached copy can never be mistaken for the new file. Hashed files can then be cached for a very long time. The HTML page that names them should have a short cache time.",
  },
  {
    id: "networking-7",
    topic: "networking",
    difficulty: 2,
    kind: "choice",
    prompt:
      "You plan to move your site to a new IP address next week. What should you do to its DNS record beforehand?",
    choices: [
      "Lower its TTL, so resolvers pick up the change sooner",
      "Raise its TTL, so resolvers remember the old address",
      "Delete it, so nobody caches it",
      "Nothing, because DNS changes reach everyone at once",
    ],
    answer: 0,
    explanation:
      "Resolvers keep an answer until its TTL runs out. Lowering it at least one old TTL ahead of the move means that most of them check again soon after you switch. Keep the old address working for a while, since some resolvers hold on longer.",
  },
  {
    id: "networking-8",
    topic: "networking",
    difficulty: 3,
    kind: "choice",
    prompt:
      "Your service holds 500,000 WebSocket connections on 10 servers. You restart all 10 to deploy, and the site goes down when they come back. What is the most likely cause?",
    choices: [
      "All the clients reconnected at the same moment",
      "WebSockets cannot be opened again after they close",
      "The servers ran out of disk space for the connections",
      "The clients switched to a different protocol for good",
    ],
    answer: 0,
    explanation:
      "Every dropped client tries to come back at once, and each reconnect costs a handshake, a login check and often a state reload. Restart servers a few at a time, and have clients wait a random, growing delay before they reconnect.",
  },
  {
    id: "networking-9",
    topic: "networking",
    difficulty: 2,
    kind: "short",
    prompt:
      "Compare short polling, server-sent events and WebSockets for showing live sports scores on a web page. Which would you choose, and why?",
    keyPoints: [
      "Polling is simple but wastes requests or adds delay",
      "Server-sent events push one way over HTTP and reconnect on their own",
      "WebSockets work in both directions but need more care to run",
      "Scores flow only from server to client, so one-way push is enough",
    ],
    sampleAnswer:
      "Polling is the easiest, but most requests would find nothing new, and updates arrive late. WebSockets work, but viewers never need to send anything, so the two-way channel is wasted effort. I would choose server-sent events, because they push updates over plain HTTP and the browser reconnects by itself.",
    explanation:
      "Match the tool to the direction and frequency of the data. If scores change once a minute, polling through a CDN is a reasonable choice too, so a well-argued answer matters more than the name you pick.",
  },
  {
    id: "networking-10",
    topic: "networking",
    difficulty: 3,
    kind: "short",
    prompt:
      "Users in Brazil say your site is slow. It is hosted only in Germany. How would you find the cause, and what might you do about it?",
    keyPoints: [
      "Measure from Brazil or from real users, and split the time into network and server parts",
      "Look at the number of round trips and the page size",
      "Serve static files from a CDN near the users",
      "Finish connections at a nearby edge, or reuse them",
      "Consider a copy of the app or data in the region if that is not enough",
    ],
    sampleAnswer:
      "I would start with timings from real users in Brazil, split into connection setup, server time and download. If it is mostly distance, I would put static files on a CDN and let it handle connections near the users, then cut the number of requests per page. If dynamic pages are still slow, I would think about a read replica and app servers in the region.",
    explanation:
      "Each round trip between Brazil and Germany takes around 200 milliseconds, so the number of trips often matters more than server speed. Measure first, because a second region is the costly option.",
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
      "A binary column in the main relational table",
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
  {
    id: "storage-3",
    topic: "storage",
    difficulty: 1,
    kind: "choice",
    prompt:
      "You need to keep seven years of invoices that are almost never opened. Which storage fits best?",
    choices: [
      "A low-cost archive tier of object storage",
      "An in-memory cache",
      "The fastest SSD volume available",
      "The local disk of one web server",
    ],
    answer: 0,
    explanation:
      "Archive tiers are cheap to store in, and in exchange reading costs more and can be slow. That suits data you must keep but rarely touch. A single server's disk is one failure away from losing everything.",
  },
  {
    id: "storage-4",
    topic: "storage",
    difficulty: 1,
    kind: "choice",
    prompt:
      "Your database is backed up every night. What else do you need before you can trust those backups?",
    choices: [
      "Regular test restores",
      "A message each night that the backup job has finished",
      "A second copy of each backup on another disk",
      "A shorter gap between the backups",
    ],
    answer: 0,
    explanation:
      "A backup is only useful if it can be restored. Files can be incomplete, corrupt or missing a key, and you do not want to learn that during an outage. Practice also tells you how long a restore takes.",
  },
  {
    id: "storage-5",
    topic: "storage",
    difficulty: 2,
    kind: "choice",
    prompt:
      "Users upload large videos through your app servers, which then copy them to object storage. The app servers are running out of bandwidth. What is the best fix?",
    choices: [
      "Give the client a short-lived signed URL to upload straight to object storage",
      "Compress the videos on the app servers after they arrive, before copying them to object storage",
      "Make the storage bucket writable by anyone",
      "Save the videos in the database instead",
    ],
    answer: 0,
    explanation:
      "The app servers add nothing by relaying the bytes. With a signed URL, they only check who is asking and approve one specific upload, and the data goes straight to storage. A public bucket would remove the relay too, but anyone could write to it.",
  },
  {
    id: "storage-6",
    topic: "storage",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A database takes a full backup every Sunday and also saves its change log all the time. On Wednesday at 14:05 someone deletes a table by mistake. How do you get back to 14:04?",
    choices: [
      "Restore Sunday's backup, then replay the log up to 14:04",
      "Restore Sunday's backup and accept losing three days",
      "Replay the log backwards from Sunday",
      "Restore Sunday's backup, then replay the whole log",
    ],
    answer: 0,
    explanation:
      "The backup is a starting point and the log holds every change since. Stopping the replay just before the mistake brings back everything up to that moment. Replaying the whole log would run the delete again.",
  },
  {
    id: "storage-7",
    topic: "storage",
    difficulty: 2,
    kind: "choice",
    prompt:
      "A dashboard sums one column over a billion rows, in a table with 80 columns. Why is a column-based format much faster here than a row-based one?",
    choices: [
      "It reads only the column it needs, and similar values compress well",
      "It keeps every column of a row next to each other, so one read returns the whole row",
      "It holds the whole table in memory",
      "It makes updates to single rows faster",
    ],
    answer: 0,
    explanation:
      "A row store normally has to read whole rows, all 80 columns, just to use one. A column store keeps each column together, so it skips the other 79. The price is that reading or changing whole single rows is slower.",
  },
  {
    id: "storage-8",
    topic: "storage",
    difficulty: 3,
    kind: "choice",
    prompt:
      "An LSM-tree storage engine writes to memory first and then flushes sorted files to disk. Why does it need compaction in the background?",
    choices: [
      "To merge files, so reads check fewer of them and old versions are removed",
      "To turn all of the files into a single B-tree in memory that replaces the ones on disk",
      "To copy the files to other servers",
      "To encrypt the files once they are full",
    ],
    answer: 0,
    explanation:
      "Files are never changed in place, so updates and deletes pile up as newer entries in newer files. Without merging, a read might have to check many files, and dead data would fill the disk. Compaction fixes both, at the cost of extra disk work.",
  },
  {
    id: "storage-9",
    topic: "storage",
    difficulty: 2,
    kind: "short",
    prompt:
      "Two million users upload the same popular image. How could you store it only once, and what must you be careful about when a user deletes it?",
    keyPoints: [
      "Hash the content and use the hash as the storage key",
      "Keep a separate record per user that points to the shared file",
      "Delete the file only when no records point to it any more",
      "Be careful about an upload arriving while the file is being deleted",
    ],
    sampleAnswer:
      "I would hash each upload and use the hash as the file's key, so identical images share one stored file. Each user has a small record that points to it. Deleting removes only that user's record, and a cleanup job removes the file after no records have pointed to it for a while, in case someone uploads it again at that moment.",
    explanation:
      "Storing by content hash makes duplicates easy to spot. The hard part is deletion, because one user's delete must not remove a file that others still use.",
  },
  {
    id: "storage-10",
    topic: "storage",
    difficulty: 3,
    kind: "short",
    prompt:
      "You store data either as three full copies, or with erasure coding (6 data pieces plus 3 parity pieces). Compare them on space, failures survived and reads.",
    keyPoints: [
      "Three copies use 3 times the space, and 6 plus 3 uses 1.5 times",
      "Three copies survive losing any 2, and 6 plus 3 survives losing any 3",
      "With copies, a read or repair needs just one copy",
      "Erasure coding has to gather several pieces to rebuild lost data",
      "Copies suit hot or small data, and erasure coding suits large, cold data",
    ],
    sampleAnswer:
      "Three copies cost 3 times the space and survive two losses. The 6 plus 3 scheme costs 1.5 times and survives three. But rebuilding a lost piece means reading six others, so repairs and reads during a failure are slower. I would keep hot data as copies and move large, cold data to erasure coding.",
    explanation:
      "Erasure coding buys cheaper durability with extra network and CPU work. How often the data is read, and how big the objects are, decides which one wins.",
  },
];
