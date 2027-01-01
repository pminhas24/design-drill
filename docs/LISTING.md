# publik listing

Submitted on December 31, 2026: https://publikhq.com/design-drill. publik held it for review until its scan finds the sign-in.

From publik's guides for [listing](https://publikhq.com/skills/publish.md), [setup](https://publikhq.com/skills/setup.md) and the
[bug button](https://publikhq.com/skills/bug-button.md), read on December 31, 2026.

## Sign-in is required

Every app on publik opens with Sign in with publik, and publik confirmed that it must come before the daily drill. The live site
runs with `PUBLIK_SIGN_IN=required`: the first screen is the sign-in, and the drill and courses open only after it.

## The bug button

Every screen has **Report a Bug** at the top right, also before a required sign-in. It opens publik's own report page inside the
app, from publik's module `src/client/publik-report.js`. The browser sends the report straight to publik, only when someone
presses **Send Report**, and the page shows everything that goes with it. It needs no key, address or account from you.

publik takes reports only for live listings. Until the listing is live, the page says that Design Drill cannot take reports yet
and keeps the text.

## Listing text

| Field | Value |
|---|---|
| `name` (18 characters at most) | Design Drill |
| `summary` (80 at most) | Learn cyber security, system design and Linux from zero, with a daily drill. |
| `category` | Study. The choices are AI, Productivity, Creative, Health, Study and Lifestyle. |
| `alternativeTo` | Leave empty. If you name a paid app, publik also needs its square logo. |
| `license` | MIT |
| `outputType` | `hosted_web` |
| `openWebUrl` | https://design-drill.onrender.com |
| `publikApi.enabled` | `false`. The app calls no AI model, so it needs no credit reason. |

`about` (1,500 characters at most, no links):

<!-- about:start -->
```text
Design Drill is a place to learn a tech subject properly and keep it fresh with daily practice. Lessons are short and in plain language, and questions with explanations follow right after.

## What you can do
- Take the Cyber Security course, from the basics to an advanced level: 51 lessons and 262 questions
- Take the System Design course, from opening a website to designing a chat app: 52 lessons and 270 questions
- Take the Linux course, from your first command to repairing a server: 50 lessons and 265 questions. You type many of the commands yourself
- Finish each with a final test and a capstone
- Look up 250 terms in a plain-language glossary
- Answer the daily drill, five system design questions that keep your streak
- Keep practicing for as long as you like, on any of 12 topics
- See questions you missed again, spaced out over days
- Learn on your phone and your laptop with the same progress

## How to set it up
1. Press the button on this page to open Design Drill in your browser. There is nothing to install, but you can add it to your home screen.
2. Press Sign in with publik and sign in. You need a publik account.
3. Press Start today's drill, or open Courses.

The first visit after a quiet time can take about a minute to load. Your progress is saved in your browser and to your account on Design Drill's server. You can export or delete it on the Progress screen. What you type in short answers stays in your browser. A bug report sends only what its page shows you.
```
<!-- about:end -->

## Everything the listing needs

- [x] A public GitHub repository with an open-source license (MIT)
- [x] No GitHub release: a hosted web app does not need one
- [x] Usage counting and the strings publik's scan looks for (`/api/v1/installs`, `/api/v1/telemetry`, `app_opened`)
- [x] The app online at an https address (DEPLOY.md, part 1)
- [x] The bug button, with the strings `/api/report` and `Report a Bug`.
- [x] publik's answer on sign-in: it must come before the daily drill
- [x] A publik account, and your approval in the browser during the listing
- [x] Your yes to the final checklist. publik fills in a draft from the repository, so compare it with this file.
- [x] The slug in `APP_SLUG` in both `src/server/publik.ts` and `src/client/publik-report.js`, where publik's scan looks for it
- [x] The app token, and sign-in switched on (DEPLOY.md, part 4)
- [ ] publik clears the listing. It was held for the sign-in, before the slug was in the code.
- [ ] The checks against the real publik listed in [pull request #6](https://github.com/pminhas24/design-drill/pull/6)

The text above was updated on January 1, 2027, when the Linux and the Command Line course was finished. The listing on publik still has the
earlier text, without that course and System Design.

To change the text, open the publik dashboard, then the app > **Listing** > **Edit listing**.
