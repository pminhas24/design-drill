# publik listing (draft, not submitted)

From publik's guides for [listing](https://publikhq.com/skills/publish.md), [setup](https://publikhq.com/skills/setup.md) and the
[bug button](https://publikhq.com/skills/bug-button.md), read on December 28, 2026. Nothing here has been sent to publik.

## Sign-in stays optional for now

publik's rule is that every app opens with Sign in with publik, and it holds a listing without that. Design Drill's sign-in is
optional, so publik may hold it. Ask publik whether optional is allowed before you submit: publik's
[support page](https://publikhq.com/support) gives mann@publikhq.com. `PUBLIK_SIGN_IN=required` follows the rule, but closes
the drill to anyone without a publik account.

## The bug button

Every screen has **Report a Bug** at the top right, also before a required sign-in. It opens publik's own report page inside the
app, from publik's module `src/client/publik-report.js`. The browser sends the report straight to publik, only when someone
presses **Send Report**, and the page shows everything that goes with it. It needs no key, address or account from you.

publik takes reports only for live listings. Until `APP_SLUG` is set and the listing is live, the page says that Design Drill
cannot take reports yet and keeps the text.

## Listing text

| Field | Draft |
|---|---|
| `name` (18 characters at most) | Design Drill |
| `summary` (80 at most) | Five system design questions a day, with short, plain explanations. |
| `category` | Education, if publik offers it. Its guide does not list the choices. |
| `alternativeTo` | Leave empty. If you name a paid app, publik also needs its square logo. |
| `license` | MIT |
| `outputType` | `hosted_web` |
| `openWebUrl` | The `https://….onrender.com` address from [DEPLOY.md](DEPLOY.md), part 1 |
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
2. Press Sign in with publik and sign in.
3. Press Start today's drill.

The first visit after a quiet time can take about a minute to load. Your answers and progress stay in your browser. A bug report sends only what its page shows you.
```
<!-- about:end -->

## Everything the listing needs

- [x] A public GitHub repository with an open-source license (MIT)
- [x] No GitHub release: a hosted web app does not need one
- [x] Usage counting and the strings publik's scan looks for (`/api/v1/installs`, `/api/v1/telemetry`, `app_opened`)
- [ ] The app online at an https address (DEPLOY.md, part 1)
- [x] The bug button, with the strings `/api/report` and `Report a Bug`. Its slug is still empty, see below.
- [ ] publik's answer on optional sign-in
- [ ] A publik account, and your approval in the browser during the listing
- [ ] Your yes to the final checklist. publik fills in a draft from the repository, so compare it with this file.
- [ ] After listing: the slug in `APP_SLUG` in both `src/server/publik.ts` and `src/client/publik-report.js`, the app token, and
      sign-in switched on (DEPLOY.md, part 4). publik's scan looks for the slug in the code, so the listing may stay held until then.
- [ ] The checks against the real publik listed in [pull request #6](https://github.com/pminhas24/design-drill/pull/6)

To submit, open https://publikhq.com/submit, or ask your coding agent to follow https://publikhq.com/skills/publish.md.
