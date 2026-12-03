# Little Island

A living yearbook for graduation. Create a little island, invite your friends; they make a resident, leave you a message and a signature in the guestbook, and keep living on the island after everyone goes their separate ways. Works on phones, in English and 中文.

CMU 15-114 Project 3 — early skeleton. See [SPEC.md](SPEC.md) for pages, flows, data model and API.

## Run locally

Requires Node.js 22.13+. No dependencies to install.

```bash
npm start
```

Then open http://localhost:3000.

## Tests

```bash
npm test
```

Runs the tests in `test/` with Node's built-in test runner against a real server on a throwaway database. The wave test drives headless Chrome and is skipped if Chrome is not found (set `CHROME_PATH` to point at it). GitHub Actions runs the same command on every push (`.github/workflows/test.yml`).

What has and has not been checked by hand is in [TESTING.md](TESTING.md).
