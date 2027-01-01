# Deploy for free

The app runs on a [Render free web service](https://render.com/docs/free). Sign-ins and progress are kept in a
[Neon free Postgres database](https://neon.com/docs/introduction/plans). Checked against both services' docs on December 28, 2026.

**If anything asks for a payment card, stop.** Neon says its Free plan needs none. Render's docs say its free services need no
payment, but in November and December 2026 some people [reported an "Add Card" popup](https://feedback.render.com/features/p/allow-free-web-services-without-credit-card-verification)
on free web services. These steps create the service by hand instead of from a Blueprint, because Blueprints were
[reported to ask for a card](https://community.render.com/t/blueprint-asking-for-credit-card-even-for-free-services/15257) too.

**Secrets go only into Render's own page.** Never put one in the repo, an issue, a pull request or a chat.

## 1. Put the drill online (about 10 minutes)

This needs no secrets and no database. Sign-in stays off.

1. Merge the deploy pull request, so that `main` has this file.
2. Open https://dashboard.render.com/register and sign up with GitHub. Choose the **Hobby** workspace ($0) if it asks.
3. Click **+ New** at the top right, then **Web Service**.
4. Choose the `design-drill` repository and click **Connect**. If it is not listed, connect GitHub from that form and allow only this repository.
5. Fill in the form:

   | Field | Value |
   |---|---|
   | Name | `design-drill`. It becomes the address, so Render adds letters if it is taken. |
   | Language | Node |
   | Branch | `main` |
   | Region | The one nearest you. Remember it for step 2. |
   | Root Directory | Leave empty |
   | Build Command | `npm ci && npm run build` |
   | Start Command | `node dist/server/server/index.js` |
   | Compute plan | **Free** |

6. Open **Advanced** and set **Health Check Path** to `/api/health`. Add no environment variables.
7. Click the button that creates the service, and wait until its page says **Live**.
8. Open the `https://….onrender.com` address at the top. Do one drill, reload, and check that your progress is still there.
   There should be no sign-in button.
9. In **Settings**, set **Auto-Deploy** to **After CI Checks Pass**.

The drill is now public. You can stop here.

## 2. Make the database (about 5 minutes)

Do this when you are ready to switch sign-in on.

1. Open https://console.neon.tech and sign up. Stay on the **Free** plan.
2. Create a project named `design-drill`. Choose the region that matches Render's:

   | Render | Neon |
   |---|---|
   | Oregon | AWS US West (Oregon) |
   | Ohio | AWS US East (Ohio) |
   | Virginia | AWS US East (N. Virginia) |
   | Frankfurt | AWS Europe (Frankfurt) |
   | Singapore | AWS Asia Pacific (Singapore) |

3. Leave Neon's other products, such as its sign-in service, off. You do not need to make a table: the app makes its own.
4. Click **Connect**, keep **Connection pooling** on, and copy the address that starts with `postgresql://`. It contains a password.
5. In Render, open the service, then **Environment** > **Add variable**. Key: `DATABASE_URL`. Value: paste the address, without
   quotes and without `psql` in front. Choose **Save only**.

## 3. List the app on publik

publik gives the app token only to a listed app. See [LISTING.md](LISTING.md).

## 4. Switch sign-in on

Do the steps in this order. With `PUBLIK_SIGN_IN` set to `required`, the app does not start until the slug and both secrets are there.
Render then keeps the last working version online.

1. Put the listing's slug in `APP_SLUG` in both `src/server/publik.ts` and `src/client/publik-report.js`, in a pull request. A test
   checks that they match. The slug is not a secret.
2. Get the app token with [publik's guide](https://publikhq.com/skills/api.md), step 2. Its commands save the token to your local `.env`
   without showing it.
3. In Render, open **Environment** and add these with **Add variable**:

   | Key | Value |
   |---|---|
   | `PUBLIK_APP_TOKEN` | Copy it from your `.env`. It starts with `pat_`. |
   | `PUBLIK_INSTALL_SECRET` | A new random value. The command below copies one to the clipboard without showing it. |
   | `DATABASE_URL` | Already there from part 2 |
   | `PUBLIK_SIGN_IN` | `required`. publik asks this of every listed app. |

   In PowerShell on Windows:

   ```powershell
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
   ```

   Keep `PUBLIK_INSTALL_SECRET` the same from then on. Changing it signs everyone out.
4. Choose **Save, rebuild, and deploy**. The log must not say "Sign in with publik is not set up". If it does, it names what is missing.
5. Open the site in a private window: the first screen must be **Sign in with publik**, with no way to the drill. Sign in. Then click **Manual Deploy** > **Restart service**, wait until it is live, and reload the site. You should still be signed in.

Do not set `NODE_ENV`, `PORT` or `RENDER`: Render sets them.

## What to expect from the free plans

| Limit | What it means here |
|---|---|
| Render stops the app after 15 minutes without visitors | A first-time visitor waits about a minute. Others open the copy in their browser at once. Files on its disk are lost, which is why sign-ins are in Neon. |
| Render: 750 hours a month for the workspace | Enough for one app that never sleeps. |
| Render Hobby: 5 GB of traffic a month | Without a card, Render suspends free services for the rest of the month instead of charging. |
| Neon: 100 compute hours a month, asleep after 5 minutes without queries | About 400 hours awake at the smallest size. |
| Neon: 1 GB of storage | A sign-in takes well under 1 KB, and one person's progress is usually under 50 KB. |

The app asks the database when someone signs in or out, changes the usage switch, or first comes back after the app restarted. It saves
progress when a person finishes a drill, lesson or test, when they put the page away, and otherwise at most every 5 minutes, and only
if something changed. If Neon is down or out of hours, people go on with the copy in their browser, and it is saved later.
Health checks, signed-out visitors and open pages never reach it. **Do not** use a service that pings the site to keep it awake.

## When something is wrong

| What you see | What to check |
|---|---|
| "Design Drill could not check your sign-in", with **Retry** | Neon may be down or out of hours. Render's log says `publik: request failed`. **Retry** works again when Neon does. |
| "Could not check your sign-in" after signing in | The database could not save it. Check `DATABASE_URL`, then press the button again. |
| "Could not reach your account just now" under **Progress** | Render's log says `progress: request failed` when Neon is the cause, and `publik: GET /installs` when publik did not say who the person is. Nothing is lost: the browser tries again. |
| Everyone gets "Too many sign-in attempts" | Render may have stopped sending `CF-Connecting-IP`, so all visitors share one limit. See `addressOf` in `src/server/publikRoutes.ts`. |
| A secret got out | Neon: reset the role's password and update `DATABASE_URL`. App token: get a new one. |
