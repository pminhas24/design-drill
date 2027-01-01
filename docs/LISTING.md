# publik listing

Submitted on December 31, 2026: https://publikhq.com/design-drill. publik held it for review until its scan finds the sign-in.

From publik's guides for [listing](https://publikhq.com/skills/publish.md), [setup](https://publikhq.com/skills/setup.md) and the
[bug button](https://publikhq.com/skills/bug-button.md), read on December 31, 2026.

## Sign-in is required

Every app on publik opens with Sign in with publik, and publik confirmed that it must come before the daily drill. The live site
runs with `PUBLIK_SIGN_IN=required`: the first screen is the sign-in, and the drill opens only after it.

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
| `summary` (80 at most) | Five system design questions a day, with short, plain explanations. |
| `category` | Study. The choices are AI, Productivity, Creative, Health, Study and Lifestyle. |
| `alternativeTo` | Leave empty. If you name a paid app, publik also needs its square logo. |
| `license` | MIT |
| `outputType` | `hosted_web` |
| `openWebUrl` | https://design-drill.onrender.com |
| `publikApi.enabled` | `false`. The app calls no AI model, so it needs no credit reason. |

`about` (1,500 characters at most, no links):

<!-- about:start -->
```text
Design Drill helps you prepare for system design interviews a few minutes at a time. Each day it gives you five questions. After each one you see the answer and a short explanation in plain language.

## What you can do
- Answer five questions a day, by multiple choice or in your own words
- Practice 12 topics, such as caching, databases, messaging and reliability
- See questions you missed again, spaced out over days
- Follow your streak, your past days and your results for each topic
- Export your progress to a file and move it to another device

## How to set it up
1. Press the button on this page to open Design Drill in your browser. There is nothing to install.
2. Press Sign in with publik and sign in. You need a publik account, and the drill opens after you sign in.
3. Press Start today's drill.

The first visit after a quiet time can take about a minute to load. Your answers and progress stay in your browser. A bug report sends only what its page shows you.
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

To change the text, open the publik dashboard, then the app > **Listing** > **Edit listing**.
