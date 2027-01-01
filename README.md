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
4. Sign in with publik (**built, switched off** until the app is listed, then **required**; tested only against a fake publik so far)
5. Free deploy on Render and Neon ([steps](docs/DEPLOY.md)) and the publik listing ([text and status](docs/LISTING.md), submitted)
6. AI explanations and short-answer feedback through the publik API

## Using it

- Answer with the mouse, by touch or from the keyboard: 1-4 to pick, Enter for next, Ctrl+Enter to check a short answer.
- **Progress** shows results by topic, past days and what is due for review.
- Progress is saved only in your browser. Export it to a file to keep a copy or move it to another device.
- **Report a Bug**, at the top right, sends publik what its page shows, and only when you press **Send Report**.

- Once Design Drill is listed on publik, its site opens with **Sign in with publik**, and the drill opens after you sign in.
  publik asks this of every listed app. Until then there is no sign-in. Signing in or out does not move your progress.

### What publik is told

Nothing while you are signed out. While you are signed in, the server sends publik two usage events: that you opened
the app, and every 30 minutes that it is still open. Each has the app's name and version, "web", a random install ID
and your publik key, so publik counts you once. Questions, answers and results are never sent. Turn it off with
**Share usage counts with publik** beside the sign-in button. publik's own words are in its
[privacy policy](https://publikhq.com/privacy#app-usage).

For each signed-in person the server stores a publik key, their handle, the usage choice and a few times. Signing out deletes them.

## Run it locally

Requires Node 20 or newer.

```sh
npm install
npm run dev      # server on :3000, client on :5173
npm test
npm run build && NODE_ENV=production npm start
```

## Set up Sign in with publik

The button stays hidden until all three of these are set:

| What | Where |
|---|---|
| The slug of the publik listing | `APP_SLUG` in `src/server/publik.ts` and `src/client/publik-report.js` |
| `PUBLIK_APP_TOKEN` | Environment, or a git-ignored `.env`. publik gives it for a [listed app](https://publikhq.com/skills/api.md). |
| `PUBLIK_INSTALL_SECRET` | The same. 32 or more random characters, the same across deploys. |

Other settings, all in [.env.example](.env.example):

- `PUBLIK_SIGN_IN`: `required` keeps the drill closed until the person signs in. A site listed on publik must use it.
  `optional`, the default, is for running your own copy. With `required`, the server does not start until all three are set.
  It closes the screens, not the questions themselves: those are public in this repository and in the page's code.
- `PUBLIK_STORE_FILE`: the file with the publik keys of signed-in people. Default: `data/publik-sessions.json`, which is
  git-ignored. Put it on a disk that outlives restarts, and not in a synced folder.
- `DATABASE_URL`: a Postgres address. When it is set, sign-ins are kept there instead of in the file. When the
  database is down, the drill still works if sign-in is optional. If it is required, people get a **Retry** button. Both stores are for one server process.
- `PUBLIK_TELEMETRY=0` or `DO_NOT_TRACK=1`: no usage counts for anyone.

One address can start 20 sign-ins in 15 minutes. Behind Render's proxy the address comes from `CF-Connecting-IP`; on another
host with a proxy, change `addressOf` in `src/server/publikRoutes.ts`.

The site must be on https (or localhost), because the cookie is Secure.

To try it without publik, run `npm run dev:fake` and open http://localhost:5173. It uses a local stand-in, and
`PUBLIK_SIGN_IN=required` works there too.
