# Karya 🗂️

A private work log, task board and report generator that runs entirely in your browser.
**No login, no server, no tracking.** Works offline and installs like an app on phone or laptop.

## Four screens + one Add button
| Screen | What's there |
|---|---|
| **Today** | Greeting & streak · open incidents / changes due soon · shift checklist (ticks reset daily) · **quick log**: type what you did (one item per line), tap a tool and a time, **Add** — "More details" adds client, ticket, what you learned and a linked task · today's entries · Focus (in progress, due soon, P1) · waiting on others |
| **Tasks** | Quick add with a due day · filter Open / Doing / Waiting / Done · search · Board view with drag & drop on laptop · each task: status, priority P1–P4, due, waiting on, steps, description, "Log work on this" |
| **＋ Add** | Work done · Task · Learning · Change · Incident · Snippet |
| **Reports** | Stand-up · End of day · This week · Last week · Month · Custom → Copy / Excel / Email / Share · where your time went |
| **More** | Work history (search, filters, 6-month heat-map, learnings) · Learning · Changes (email draft) · Incidents & RCA (copy RCA) · Snippets (one-tap copy, warns on secrets) · Shift checklist · Settings & data |

Keyboard (laptop): `N` add · `L` log · `T` task · `S` stand-up · `/` search · `1–4` screens · `Enter` add · `Shift+Enter` new line · `Ctrl+Enter` save · `Esc` close.

## Upload / download
Upload your own daily-log Excel (merged date cells handled), a Karya Excel export, or a backup. Uploading the same file twice is safe — duplicates are skipped. Download everything, this week or this month as Excel, or a JSON backup.

## App lock
Settings → App lock: 4-digit PIN or password. While it's on, everything is encrypted in the browser (AES-256-GCM, key from PBKDF2-SHA256, 600,000 rounds) and the app locks after 1–30 minutes of no use. The PIN/password is never stored, so it can't be recovered — only erased. Backups are encrypted while the lock is on; Excel downloads are not.

## Host on GitHub Pages
1. Put everything in this folder in a public repo (keep `css/` and `js/`).
2. Settings → Pages → Deploy from a branch → `main` / root → Save.
3. Open `https://<username>.github.io/<repo>/`.
After changing files, bump `VERSION` in `sw.js`.

## Privacy
The code contains no personal data. Your entries exist only in the browser you use; clearing site data deletes them, so download a backup now and then. Don't store passwords, tokens or keys. A strict Content-Security-Policy blocks all outside scripts and network calls. Excel support uses SheetJS Community Edition 0.18.5 (Apache-2.0), bundled in `js/vendor/` — only upload Excel files you trust.
