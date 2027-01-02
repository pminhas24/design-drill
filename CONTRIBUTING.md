# Adding questions

Every question, choice and explanation in Design Drill must be original writing.
Do not copy or paraphrase questions, explanations, names or layouts from paid courses,
books, apps or interview prep sites.

- Add questions to `src/content/questions.ts`.
- Ids are `<topic>-<number>` and are never reused, even after a question is removed,
  because a person's progress is stored by id.
- For multiple choice, list the correct choice first and set `answer: 0`.
  The app shuffles choices before showing them.
- Keep explanations to 1-4 plain sentences that say why, not just what.
- Name an answer by what it says, never by its place ("the second option", "B"): the choices stand in a new order each time.
- A question of the kind `command` asks for a shell command. `accept` lists what counts as right, the one to show first. Spaces, quotes,
  the order of options and long option names are taken care of by `src/shared/command.ts`, so list only ways that differ in more than
  that. If a command has options that take a value, add it to `SPECS` there. `output` is what the shown command might print: run it
  where you can. What people type is only compared, never run.
- Short-answer questions list 2-5 `keyPoints` a good answer covers, plus a `sampleAnswer`.
- Run `npm test` before opening a pull request. The validator catches duplicate ids,
  bad answer indexes and missing fields.

# Adding a course

A course has units, a unit has short lessons and a quiz, and the course can end with tests.
`src/content/courses/cyber-security` is the example to follow. Its types are in `src/content/courses/types.ts`.

1. Make a folder in `src/content/courses` with one file per unit and an `index.ts` that exports the course.
2. Add the course to `src/content/courses/catalog.ts` with its counts and the size of each unit. Nothing else needs to change: the screens, the progress,
   the review and the export work for every course in that list, and the course loads only when someone opens it.
3. Add a `glossary.ts` with the course's terms, each with the lesson that explains it, and name it in `src/content/glossary.ts`.
4. Run `npm test`. The validator checks the ids, the counts, the text format, the sources and every question.

- Ids of lessons, tests and questions are never reused or renamed, because progress is stored by them.
- A lesson is 120 to 700 words of plain language, then at least two questions, then links to its sources. Two of the questions must not
  be short answers, because the unit's **Test out** quiz takes two from each lesson.
- Mark `code`, **bold** and *emphasis* in lessons and questions with the usual signs. Lines of diagrams and code samples have at
  most 36 characters, so that they fit on a phone.
- When another course explains something already, name that lesson in `related` instead of repeating it. A test checks the title.
- A course without final tests is still being written: nobody can finish it or get its certificate yet.
- Give each unit a level, and do not let the levels go down from one unit to the next.
- In `pick`, the right answer comes first. Keep it from being the longest: a test fails if that gives too many answers away.
- In a security lesson, explain how an attack works so that people can spot and stop it. Leave out working malware and steps
  for attacking real systems.
- After writing, answer every question again without looking at the key.

A finished course gets its completion page and certificate without extra work: they use the title of the course, and the title and
`summary` of each unit. So write a summary that also reads well as "what you learned". The id `completed` is taken by that page. The
date is saved when the last lesson or test is done, and a course with a saved date stays finished when you add lessons to it.

# Adding a lab

A lab gives a realistic task, lets people try things in any sensible order, and checks the result instead of one exact answer.
The types are in `src/labs/types.ts`. There are these kinds:

- `terminal`: a practice terminal with files you set up. Examples: `src/content/courses/linux/labs`.
- `board`: lines to mark, settings, tables and steps to put in order. `preview` shows what the choices lead to. Examples:
  `src/content/courses/cyber-security/labs`.
- `design`: parts to choose and connect, under load. Designs are written in short, such as `"lb server*3 users>lb lb>server"`. Examples:
  `src/content/courses/system-design/labs`.

1. Write the lab in the `labs` folder of its course, add it to the list in `labs/index.ts`, and raise `labs` in `catalog.ts`.
2. Give it an id of the form `lab-<words>`. It is never renamed or reused, because progress is stored by it.
3. Write the task, at least two goals, at least three hints (from a nudge to nearly the answer), one solution, and a short recap.
4. Each goal's `check` looks at the state and returns `null`, or says what is still missing without giving the way away. Never
   check which commands were used, only what came out of them.
5. List other good ways in `otherWays`. The tests run them all, and the solution, and check that the start does not count as done.

- Labs are optional. They must not change scores, streaks, the drill, or a course someone has finished.
- Everything works by touch and by keyboard, on a screen 320 pixels wide, and without a connection.
- Use made-up companies, people and addresses. For addresses, take the ranges kept for examples (192.0.2.0/24, 198.51.100.0/24,
  203.0.113.0/24) and names that end in `.example`. Teach defense: no working attack on a real system.

## The model of the design labs

`src/labs/design.ts` works out what happens to a design under load. It is made to teach what matters first, and not to predict a real
system. `RULES` in the same file explains it to the person, so change both together, and keep the rules few. Goals check what a design
can do, and never how it looks, so that every good design counts. Write two or more in `otherWays`. The tests try them all.

## The practice terminal

`src/labs/shell` is a small pretend Linux computer. It is data in memory: it never runs anything on a real one, and never uses `eval`.
Commands are in `commands/`. One that is not there, or an option it lacks, must say so clearly and not fail in a strange way.

Its output is compared with a real Ubuntu 24.04. After you add a command or a lab, add lines to `testing/cases.ts` (a lab's solutions
are included by themselves) and run this, which needs Docker and takes under a minute:

```sh
npx tsx src/labs/shell/testing/real.ts
```

It starts throwaway containers without a network, and writes what the real commands printed to `testing/real.json`. `npm test` compares
the practice terminal with that file. Services, processes and disks (`systemctl`, `journalctl`, `ps`, `kill`, `curl`, `ss`, `df`) do not work in
such a container. They were compared by hand with a container that runs systemd, and show less detail than the real ones.
