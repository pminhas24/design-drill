# System Design course: outline

What the course covers: 10 units, 52 lessons and 270 questions. Each unit ends with a quiz of eight questions. The course ends with a
final test and a capstone.

| Unit | Level | Lessons |
|---|---|---|
| 1. How a website works | Beginner | What happens when you open a website; names and addresses (DNS); connecting (TCP, TLS, HTTP); servers, code and data; APIs |
| 2. Networks and API design | Beginner | Latency and bandwidth; designing requests; long lists and changing an API; retries and limits; live updates |
| 3. Databases | Beginner | Tables, keys and queries; indexes; transactions; kinds of databases; databases under a live app |
| 4. Estimation and load balancing | Intermediate | Rough numbers; storage, bandwidth and memory; scaling up and out; load balancers; choosing a server |
| 5. Caching and storage | Intermediate | Why caches work; keeping a cache honest; when caches fail; CDNs and browser caches; files and object storage; how data survives |
| 6. Replication, partitioning and consistency | Intermediate | Copies of a database; when the primary fails; splitting data; hot spots and moving data; what readers may see; agreeing on one answer |
| 7. Messaging | Intermediate | Queues; duplicates and failures; topics, logs and order; changes across services; when the queue grows |
| 8. Reliability and monitoring | Advanced | Measuring reliability; timeouts, retries and breakers; surviving failures; overload and safe releases; monitoring and alerts |
| 9. Designing systems: short links and chat | Advanced | Working through a design interview; a URL shortener, twice; a chat app, twice |
| 10. Designing systems: feeds and video | Advanced | A news feed, twice; video streaming, twice; finding weak points and growing ten times |
| Final test | | Twenty new questions from all units |
| Capstone | | Stagelight, a shop for concert tickets: choose the design, find its weak points, then handle ten times the traffic |

## Topics

The 12 topics of the daily drill, and where the course covers them: networking (1, 2), API design (1, 2), databases (3), estimation (4),
load balancing (4), caching (5), storage (5), replication, partitioning and consistency (6), messaging (7), reliability (8).
Monitoring is in unit 8 and the design interview in unit 9. Units 9 and 10 use all of them together.

## Questions

Drill questions are asked again where they fit, through `drill()` in `sources.ts`. In the course they have an id of their own, so the
results, reviews and streak of the daily drill are not touched. That is where 105 of
the 270 questions come from. The others are new.
