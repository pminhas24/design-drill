# Linux and the Command Line: outline

The third course: 10 units with about 50 short lessons. Each unit ends with a quiz of eight questions. The course ends with a final
test and a capstone. About half of the questions ask for a typed command.

| Unit | Level | Lessons |
|---|---|---|
| 1. First steps | Beginner | What Linux is; a safe place to practice (WSL, Mac, virtual machine); how a command is built; help, keys and history; errors and safe habits |
| 2. Files and folders | Beginner | The tree and paths; looking around; create, copy, move; deleting; wildcards and links |
| 3. Reading and searching text | Beginner | Reading files; nano and vim; grep; regular expressions; find |
| 4. Pipes and text tools | Intermediate | Pipes; redirecting; sorting and counting; columns, sed and awk; xargs and tee |
| 5. Users and permissions | Intermediate | Users and groups; reading permissions; chmod; owners and sudo; managing accounts |
| 6. Processes, services and software | Intermediate | Processes; signals and jobs; services; installing software; the environment |
| 7. Networking and SSH | Intermediate | Addresses and names; ports and requests; SSH; keys; copying files |
| 8. Shell scripts and schedules | Advanced | A first script; variables and quotes; decisions and loops; failing safely; cron and timers |
| 9. Logs, disks and backups | Advanced | The journal; log files; where the space went; disks and mounting; backups |
| 10. Security and troubleshooting | Advanced | Updates and accounts; SSH and the firewall; a method; a slow server; a site that is down |
| Final test | | Twenty new questions from all units |
| Capstone | | A broken server, to diagnose and repair step by step |

The lessons use Ubuntu 24.04 and say where a Mac or another distribution differs. **Careful** marks commands that can delete data or
lock you out. The commands that can be run safely were run in a throwaway Ubuntu 24.04 container. Most were run in
Ubuntu 26.04 too, and the lessons say where it differs, such as `wtmpdb last` instead of `last`.

## Labs

Optional tasks in a practice terminal. Its output is compared with a real Ubuntu 24.04 (see [CONTRIBUTING.md](../CONTRIBUTING.md#the-practice-terminal)).

| Lab | Goes with unit |
|---|---|
| Find the lost recording | 2 |
| Tidy up a full folder | 2 |
| Three lists become one | 4 |
| Read a web server's log | 4 |
| Close what stands open | 5 |
| A folder for the team | 5 |
| A service that does not start | 6 |
| Write a backup script | 8 |
| The disk is full | 9 |
| Repair the shop | 10 |
