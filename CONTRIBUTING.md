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
- Short-answer questions list 2-5 `keyPoints` a good answer covers, plus a `sampleAnswer`.
- Run `npm test` before opening a pull request. The validator catches duplicate ids,
  bad answer indexes and missing fields.
