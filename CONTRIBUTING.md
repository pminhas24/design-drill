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
- Give each unit a level, and do not let the levels go down from one unit to the next.
- In `pick`, the right answer comes first. Keep it from being the longest: a test fails if that gives too many answers away.
- In a security lesson, explain how an attack works so that people can spot and stop it. Leave out working malware and steps
  for attacking real systems.
- After writing, answer every question again without looking at the key.
