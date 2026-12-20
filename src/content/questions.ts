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
