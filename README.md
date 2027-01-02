# Design Drill

A place to learn a tech subject properly and keep it fresh with daily practice. Courses teach a subject from the basics up in
short lessons with questions. The daily drill brings back what you learned in a few minutes. Every lesson, question and
explanation in this repository is original work.

Design Drill is built to be listed on [publik](https://publikhq.com), and it is open source under the MIT license.

## Status

Early MVP, live at https://design-drill.onrender.com and built in small pull requests:

1. Project skeleton: Express server, React client, tests, CI
2. Original question bank and a validator
3. Daily quiz flow with streaks, spaced review of missed questions and extra practice
4. Sign in with publik (**required** on the live site)
5. Free deploy on Render and Neon ([steps](docs/DEPLOY.md)) and the publik listing ([text and status](docs/LISTING.md), submitted)
6. Courses: Cyber Security, System Design, Linux and the Command Line, and Networking ([how to add one](CONTRIBUTING.md#adding-a-course))
7. AI explanations and short-answer feedback through the publik API
8. Hands-on labs ([how to add one](CONTRIBUTING.md#adding-a-lab))
9. A page and a certificate for a finished course

## Using it

- **Home** shows new people what this is and the courses to pick from: pick one, press **Start**, and the first lesson is there. Later it
  shows where to continue, today's drill, what is due for review and your streak.
- **Drill** is five questions a day, and it keeps your streak. It asks about lessons you have finished in any course: first what you
  missed, then what is due for review, then a mix. If that is not enough, the first unit of your current course fills it up. Until you
  start a course, it is five system design questions. **Choose subjects** lets you decide what it asks about.
- When the drill is done, **Keep practicing** gives you as many more system design questions
  as you like, from all topics or one you pick. Extra practice counts toward your results and reviews, not your streak.
- **Courses** has whole subjects. A course has units, a unit has short lessons and a quiz. Everything is open from the start, and
  **Continue** takes you to what is next. In a lesson, questions you miss come back at the end until you get them right, and the score
  counts your first try. They also come back in the course's review.
- **Test out** in a unit you know already: two questions from each of its lessons, and with 80% right the whole unit counts as done. If
  you get fewer right, you see which lessons to take.
- When a question comes back, its answers are in a new order, and the right one is never where it was last time.
- The **Cyber Security** course goes from the basics to an advanced level in 10 units and 51 lessons. It ends with a final test and a
  capstone, where you find the weaknesses in a realistic system and choose the fixes. Each lesson links its sources.
- The **System Design** course starts from zero, with what happens when someone opens a website, and goes to an advanced level in 10
  units and 52 lessons. The last units design whole systems step by step: a URL shortener, a chat app, a news feed and video
  streaming. It ends with a final test and a capstone, where you choose a design, find its weak points and prepare it for ten times
  the traffic. Here is the [outline](docs/SYSTEM_DESIGN.md).
- The **Linux and the Command Line** course starts from zero as well. In many of its questions you type the command yourself. It is only
  compared with the right ones, never run. It has 10 units, 50 lessons and 265 questions, and ends with a broken server that you diagnose
  and repair step by step. The [outline](docs/LINUX.md) lists everything.
- The **Networking** course starts with what happens between pressing Enter and seeing a page, and goes on to home networks, subnets,
  routing, firewalls and cloud networks. It has 10 units, 52 lessons and 281 questions, some of them typed commands. Every subnet answer
  is worked out by a test. It ends with a final test and a capstone, where you connect two offices and repair what goes wrong. Here is
  the [outline](docs/NETWORKING.md).
- **Labs**, at the end of a course's page, are real tasks to try out what you learned. Do them in any order that makes sense: **Check my
  work** looks at the result, not at how you got there. Hints open one at a time, **Show solution** is always there, and a short recap
  follows. Labs are optional, and change no score, streak or finished course. They work offline and are saved like lessons.
- The ten **Linux labs** run in a practice terminal: a small pretend computer, written for this app, with its own files, users,
  permissions and services. They go from finding a lost file to repairing a broken shop. Nothing you type runs on a real computer. Its
  output is compared with a real Ubuntu 24.04 for more than 700 commands, and it says so when it does not know a command.
- In the nine **Cyber Security labs** you mark, choose and put in order: find the phishing, trace an attack through a log, repair unsafe
  code, tighten rights. You see at once what your choices lead to. All companies and addresses are made up.
- In the seven **System Design labs** you choose and connect parts, such as web servers, a cache and a queue. Then you raise the traffic or
  let a part fail, and see what happens. The model behind it is simple, and its rules are shown in each lab.
- In the ten **Networking labs** you plan subnets, repair routing tables, read a recording of packets, and find out why a site won't
  load. The way of each packet is worked out in your browser, and nothing is sent over a real network.
- **Finish a course**, with every unit, the final test and the capstone, and a page shows what you learned. Type your name there to
  download a certificate as an image. It is made in your browser, and your name stays on that device. The certificate is from Design
  Drill and is not an official certification. Units you tested out of count, and labs are not needed.
- The **glossary**, under **Courses**, explains the terms of all courses in plain words. Search it, and go to the lesson behind a term.
- Add the site to your phone's home screen to open it like an app.
- After the first visit the app opens at once, and works without a connection: the drill, the glossary, and every course you have opened
  in that browser. Your answers are saved to your account when the connection is back. Signing in, AI help and bug reports need a connection.
- A new version is fetched in the background and starts the next time you open the app, or when you press **Start it now** at the bottom
  of the page. Your progress and the question on screen stay.
- Answer with the mouse, by touch or from the keyboard: 1-4 to pick, Enter for next, Ctrl+Enter to check a short answer.
- **Explain it another way**, after any question, and **Get feedback**, on a written answer, ask an AI. Nothing is sent until you press
  the button, and the text beside it says what goes where. AI can be wrong. It never changes your score, your reviews or your streak,
  and everything else works without it. See [AI help](#ai-help).
- **Progress** shows what is due for review, the weakest units of each course with a button to practice them, results by topic and past days.
- Your progress is saved in your browser and, while you are signed in, to your account, so your phone and laptop match. The app works the
  same when your account cannot be reached, and catches up later. You can export it to a file, add a file's progress to what you have,
  and delete all of it under **Progress**.
- **Report a Bug**, at the top right, sends publik what its page shows, and only when you press **Send Report**.

- The site opens with **Sign in with publik**, and the drill and courses open after you sign in. publik asks this of every listed app.
  What you did on a device before signing in is added to your account. Signing out leaves a copy in the browser.

### What publik is told

Nothing while you are signed out. While you are signed in, the server sends publik two usage events: that you opened
the app, and every 30 minutes that it is still open. Each has the app's name and version, "web", a random install ID
and your publik key, so publik counts you once. These counts never include questions, answers or results. Turn them off with
**Share usage counts with publik** beside the sign-in button. AI help is separate, and is sent only when you press a button for it. publik's own words are in its
[privacy policy](https://publikhq.com/privacy#app-usage).

### AI help

- **Explain it another way** sends the question, its answer and explanation, and for multiple choice what you picked. **Get feedback**
  sends the question, its key points and sample answer, and what you wrote. Feedback names what was good, what was missing and one thing
  to improve.
- The browser asks Design Drill's server, and the server asks the [publik API](https://publikhq.com/developers) with your own publik
  key. publik passes the request to an AI company. Design Drill keeps neither your text nor the AI's answer.
- Each request uses your own publik credit: a trial, a plan or a pack. Without credit, publik refuses the request and nobody is charged. The
  app then offers **Get a plan** and **Use my own key**. Whoever runs Design Drill does not pay for these requests.
- **Use my own key** takes an OpenAI or OpenRouter key. It stays in your browser until you remove it or sign out. The server passes it
  on with each request and does not keep or log it.
- A written answer can have up to 4,000 characters, and each person can ask 15 times in 10 minutes.
- What you write is treated as an answer to judge, never as instructions.

### What the server stores

- For each signed-in browser: a publik key, your handle, publik's ID for you in this app, the usage choice and a few times. Signing out
  deletes them.
- For each person, under that ID: which questions you answered, whether you were right and when, your past days and streak, and your
  place in each course, with the day you finished it. What you type in answer to a question is never stored there: a command stays in your browser, and so
  does a short answer, unless you press **Get feedback**. Labs are different: what you do in one, with your choices, your designs, and the commands and files you type in
  a practice terminal, is saved there until you finish it or start over, so that you can go on with it on another device.
- **Progress** > **Delete my progress** deletes this progress from the server and the browser, and from your other devices when they next
  open the app. The server keeps only your ID and the number of deletes, which is how your other devices know.

### What the browser keeps

Your progress, the app's own files (`src/offline/sw.js`), the name you typed for a certificate, and who signed in last. That name is
never sent to the server and is not in an exported file. Empty its field to remove it. So someone who was signed in gets in without a
connection, and the server decides as soon as it answers. Nobody gets in without a connection after signing out, or in a new browser.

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
- `DATABASE_URL`: a Postgres address. When it is set, sign-ins are kept there instead of in the file, and people's progress is saved
  there too. Without it, progress stays in each browser. When the
  database is down, the drill still works if sign-in is optional. If it is required, people get a **Retry** button. Both stores are for one server process.
- `PUBLIK_TELEMETRY=0` or `DO_NOT_TRACK=1`: no usage counts for anyone.

One address can start 20 sign-ins in 15 minutes. Behind Render's proxy the address comes from `CF-Connecting-IP`; on another
host with a proxy, change `addressOf` in `src/server/publikRoutes.ts`.

The site must be on https (or localhost), because the cookie is Secure.

To try it without publik, run `npm run dev:fake` and open http://localhost:5173. It uses a local stand-in, and
`PUBLIK_SIGN_IN=required` works there too. Its AI answers are made up. `FAKE_CREDIT=0` shows what a person without credit sees.
