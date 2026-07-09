# Pregnancy Companion — PWA (Step 1: App Shell)

## What's in this step
- `public/manifest.json` — tells the browser this is an installable app (name, icons, colors)
- `public/sw.js` — a minimal service worker (required for installability; offline caching comes in Step 2)
- `public/icons/` — placeholder app icons (swap these for real ones whenever you like)
- `index.html` — links the manifest + sets the theme color / iOS meta tags
- `src/App.jsx` — your app UI (the prototype we built earlier)

## Run it locally
1. Install [Node.js](https://nodejs.org) if you don't have it (LTS version).
2. Open a terminal in this folder and run:
   ```
   npm install
   npm run dev
   ```
3. Open the URL it prints (usually `http://localhost:5173`).

## Test installability
A service worker only activates over **HTTPS** or on **localhost** — so local dev is enough to test this part.
- **On desktop Chrome:** look for an install icon (⊕) in the address bar.
- **On Android:** deploy it somewhere with HTTPS first (see below), open it in Chrome, then use "Add to Home Screen" from the menu.

## Deploying so you can test on your actual phone
Free options that give you HTTPS automatically:
- [Vercel](https://vercel.com) — connect this folder / a GitHub repo, it deploys automatically
- [Netlify](https://netlify.com) — drag-and-drop the `dist` folder after running `npm run build`

Once deployed, open the link on your Android phone in Chrome → menu → **Add to Home Screen**. It'll behave like an installed app.

## Step 2: Offline caching (done)
`sw.js` now caches the app shell on first visit, and caches anything else
(JS/CSS bundles) the first time it's fetched. On repeat visits, cached files
are served instantly, and if you're offline, the app still opens using what
was cached last time.

### How to test it
1. Rebuild and redeploy (see below), or just run `npm run dev` and load the
   app once so the service worker installs and caches everything.
2. **Important:** because service workers cache aggressively, if you update
   the app later, do a hard refresh (or in DevTools → Application →
   Service Workers → "Update on reload") to see changes.
3. To test offline: open DevTools → **Network** tab → set throttling to
   **Offline** → refresh the page. It should still load.
4. On your phone: turn on **Airplane Mode**, then open the installed app
   from your home screen. It should still open (though anything not yet
   cached, like a future backend call, won't work).

### Redeploying to Netlify with the update
1. `npm run build`
2. Go back to Netlify ([app.netlify.com/drop](https://app.netlify.com/drop) again works for a new drop)
3. Drag in the new `dist` folder
4. On your phone, close the app fully and reopen it (or hard-refresh) so it picks up the new service worker

## Step 3: Local data storage (done)
Your current week, mood log, and medication list now save to **IndexedDB**
(`src/db.js`) — a storage database built into the browser. Data stays on
the device, persists across refreshes and app restarts, and needs no
internet connection.

### How to test it
1. Rebuild (`npm run build`) and redeploy, or just run `npm run dev`.
2. Change the week slider, log a mood, check off a medication.
3. Fully close the app and reopen it (or refresh the page) — your changes
   should still be there.
4. On your phone: same test — swipe the app away, reopen it, check the data held.

**Note:** this data lives only on this specific device/browser right now.
If you install the app on a different phone, or clear browser data, it
starts fresh. Syncing across devices needs a backend — that's a later step.

## Step 4: Medication reminders (done)
Go to the **Meds** tab and tap **Enable** to turn on notifications. Once
granted, the app schedules a local reminder for each medication's time
(daily, repeating). Tapping a notification opens the app.

### Honest limitations of this step
- These are **local** notifications — scheduled by the app while it's
  open or recently backgrounded. Android is fairly forgiving about keeping
  this alive, but if the phone hasn't opened the app in many hours, the
  reminder may not fire.
- **iOS Safari** support for installed-PWA notifications is limited/newer
  and less reliable than Android — test on Android first.
- For guaranteed reminders regardless of how long the app's been closed
  (like a "real" app), you need **Step 5: a backend with Web Push** — the
  server holds the schedule and pushes to the phone even if the app hasn't
  been opened in days. Worth doing once you're past the prototype stage.

### How to test it
1. Rebuild + redeploy as before.
2. Open the app, go to **Meds**, tap **Enable**, allow the browser permission prompt.
3. Add a medication with a time a minute or two in the future (e.g. current time + 2 min) to test quickly.
4. Leave the app open (or just backgrounded, not force-closed) and wait — you should get a notification.

## Step 5: Login + cross-device sync (done)
Auth is handled by **Supabase** (a free backend service). Sign-in uses
email one-time codes — no password to manage. Once signed in, your week,
mood log, and medications sync to the cloud and pull back down on any
device you log into.

### One-time setup (you do this part)
1. Go to [supabase.com](https://supabase.com) → create a free account → **New project**.
   Pick any name/region/password (the DB password isn't the login password — just save it somewhere).
2. Once the project is ready: **Project Settings → API**. Copy the **Project URL** and the **anon public key**.
3. Open `src/supabaseClient.js` in this project and paste them in:
   ```js
   const SUPABASE_URL = "https://xxxxx.supabase.co";
   const SUPABASE_ANON_KEY = "eyJ...";
   ```
4. In Supabase: **SQL Editor → New query** → paste the contents of `supabase-schema.sql` (included in this project) → **Run**. This creates the table and locks it down so each person can only ever see their own data.
5. Email OTP is on by default in Supabase — no extra setup needed. (Note: on the free tier, Supabase uses a shared email sender with modest daily limits — fine for testing, upgrade later if needed for real users.)

### Install the new dependency and run
```
npm install
npm run dev
```
You should now see a sign-in screen before the app loads.

### How it syncs
- On login, the app pulls your saved data from Supabase.
- Any change (week slider, mood log, meds) saves locally *and* pushes to Supabase.
- If you're offline, changes still save locally (IndexedDB) and sync next time you're online — though right now it doesn't retry a failed push automatically; that's a nice upgrade for later.

## Step 6: AI companion chat (done — local Ollama version)
A new **Ask** tab lets her chat with an AI companion. The backend lives in
`server/` and is deliberately provider-agnostic: it runs on **Ollama**
(free, local) today, and can switch to the **Claude API** later by
changing an environment variable — no frontend changes needed.

### One-time setup
1. Install [Ollama](https://ollama.com) (desktop app, free).
2. Pull a model:
   ```
   ollama pull llama3.1
   ```
3. Install the chat server's dependencies:
   ```
   cd server
   npm install
   ```

### Running it (two terminals)
```
# Terminal 1 — the chat backend
cd server
npm start

# Terminal 2 — the app itself
npm run dev
```
Go to the **Ask** tab in the app and try chatting.

### Important limitation to know about
This local setup only works while testing **on your own computer** — your
phone can't reach `localhost:3001` on your laptop. This is fine for now
(you're testing conversation quality and safety behavior), but to use
Ask from your actual phone, the server needs to be deployed somewhere
reachable — that's a good next milestone once the chat feels right.

### Switching providers (Ollama, OpenAI, or Claude)
The server supports three providers — swap with one environment variable, no frontend changes:

```
# Ollama (local, free) — default
npm start

# OpenAI (gpt-5.4-mini)
PROVIDER=openai OPENAI_API_KEY=sk-... npm start

# Claude (claude-haiku-4-5)
PROVIDER=claude ANTHROPIC_API_KEY=sk-ant-... npm start
```
Get an OpenAI key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys).

### About the safety system prompt
`server/index.js` includes a system prompt that stops the assistant from
diagnosing, prescribing, or minimizing symptoms, and tells it to point to
emergency care or the person's doctor when something sounds urgent. This
is a starting point, not a substitute for real clinical review if this
app is ever used by real people — worth having a medical professional
review the prompt and responses before any real launch.

## What's next (Step 7)
Deploying the chat server somewhere reachable from a phone (so Ask works outside your home network), and eventually deciding on Ollama-on-a-server vs. Claude API for real users.
