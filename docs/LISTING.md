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
| `summary` (80 at most) | Learn cyber security, system design, Linux and networking with a daily drill. |
| `category` | Study. The choices are AI, Productivity, Creative, Health, Study and Lifestyle. |
| `alternativeTo` | Leave empty. If you name a paid app, publik also needs its square logo. |
| `license` | MIT |
| `outputType` | `hosted_web` |
| `openWebUrl` | https://design-drill.onrender.com |
| `publikApi.enabled` | `true`, since AI help was added. Change it on the dashboard: see below. |
| `publikApi.products` | `ai.chat` |
| `publikApi.creditReason.why` (240 at most) | Lessons, questions and the drill need no credit. When you ask for another explanation or for feedback on a written answer, a paid AI model writes it. |
| `publikApi.creditReason.features` (80 each at most) | "Another explanation of any question" and "Feedback on a written answer" |

`about` (1,500 characters at most, no links):

<!-- about:start -->
```text
Design Drill is a place to learn a tech subject properly and keep it fresh with daily practice. Short lessons in plain language, with questions right after.

## What you can do
- Take the Cyber Security, System Design, Linux and Networking courses, from zero to advanced: 205 lessons and 1,078 questions, some of them typed commands
- Try hands-on labs, such as repairing a server or a network
- Answer five questions a day from lessons you finished, and keep your streak
- See questions you missed again, spaced out over days, and practice your weakest units
- Ask an AI to explain a question another way, or for feedback on a written answer. This uses your publik credit, and everything else works without it
- Download a certificate when you finish a course (not official)
- Learn on phone and laptop with the same progress, also offline after your first visit

## How to set it up
1. Press the button on this page to open Design Drill in your browser.
2. Press Sign in with publik and sign in. You need a publik account.
3. Pick a course and press Start.

The first visit can take about a minute to load. Your progress is saved in your browser and to your account on Design Drill's server. You can export or delete it on the Progress screen. What you do in a lab is saved there too. A short answer stays in your browser unless you press Get feedback, which sends it to an AI through publik. AI can be wrong, and it never changes your score. A bug report sends only what its page shows you.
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

The text above was updated on January 1, 2027, for AI help, the labs, the certificate and the Networking course. The listing on publik still has an earlier text, which says that
answers stay in the browser.

## What to change on publik for AI help

On the publik dashboard, open the app:

1. **API** > **Change publik API**: switch it on, choose AI chat (`ai.chat`), and paste the credit reason from the table above.
2. **API** > **First credit for new users**: leave it off. It is the one setting there that is paid from your side, out of a publik
   fellowship grant if you have one.
3. **Listing** > **Edit listing** > **About**: paste the text above.

People pay for their own AI requests, from their own publik trial, plan or pack. That is how publik describes it in its guides for the
[API](https://publikhq.com/skills/api.md) and [pricing](https://publikhq.com/pricing), read on January 1, 2027. A new publik account can
also get $0.10 from publik when it links its first app. If you have a fellowship grant, publik takes that from the grant. It comes with
the sign-in, and AI help does not change it.

To change the text, open the publik dashboard, then the app > **Listing** > **Edit listing**.
