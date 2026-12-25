# Design Drill

A short daily system design quiz for people preparing for software engineering interviews.
Each day brings a small set of multiple-choice and short-answer questions with plain-language
explanations. Every question and explanation in this repository is original work.

Design Drill is built to be listed on [publik](https://publikhq.com), and it is open source under the MIT license.

## Status

Early MVP, built in small pull requests:

1. Project skeleton: Express server, React client, tests, CI
2. Original question bank and a validator
3. Daily quiz flow with streaks and spaced review of missed questions
4. Sign in with publik
5. AI explanations and short-answer feedback through the publik API
6. publik listing manifest and deploy notes

## Using it

- Answer with the mouse, by touch or from the keyboard: 1-4 to pick, Enter for next, Ctrl+Enter to check a short answer.
- **Progress** shows results by topic, past days and what is due for review.
- Progress is saved only in your browser. Export it to a file to keep a copy or move it to another device.

## Run it locally

Requires Node 20 or newer.

```sh
npm install
npm run dev      # server on :3000, client on :5173
npm test
npm run build && NODE_ENV=production npm start
```
