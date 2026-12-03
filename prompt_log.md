# Prompt log — Little Island

## Tools used

| Tool | What it was used for |
| --- | --- |
| Claude (Opus 5.5) in the Claude app | The whole project: spec, code, tests, CI workflow, reviews, docs. It worked in a cloud workspace linked to my Windows computer through the Claude desktop app. |
| Claude's link to my computer (device bridge) | Read and wrote files in my local `little-island` and `0l-l.github.io` folders. It could not write into `.github/`. |
| Claude desktop app's built-in browser | Checked the GitHub repo, created the Railway project and volume, ran the live walkthrough, took the portfolio thumbnail. I signed in to Railway myself. |
| Playwright + headless Chrome (in Claude's workspace) | Scripted walkthroughs, edge-case checks and screenshots. |
| Node's built-in test runner (`node:test`) | The committed tests (`npm test`). |
| GitHub Desktop | I created the repo and committed / pushed. |
| GitHub Actions | Runs `npm test` on every push. |
| Railway | Hosting, with a persistent volume for the SQLite file. |
| `olivia-ui-style` (my Claude skill) | My visual rules for UI work: game mode, readable spacing, no emoji in art, EDIT ME theme variables. |

## Key prompts

I wrote my prompts in Chinese; they are translated to English below. Prompts 1–10 are paraphrased from the session summary, because the exact wording was no longer available in the chat; prompts 11 onward are translated from my exact words.

### Building the game
1. Set up a new public repo `little-island` for Project 3: check the workspace and GitHub, write `SPEC.md`, `.gitignore` and a skeleton, commit, push if allowed, and tell me the run command and link. Stack: plain HTML/CSS/JS, a Node backend, SQLite.
2. "I just created a new repo called little-island in GitHub Desktop; now put what you made into it." Then: "Give me the command to go into this folder and run npm start."
3. Add an owner: only the device that created the island runs it; the invite must not just be the site link; everyone else only observes.
4. How can I test this on other devices, and with friends elsewhere?
5. Invited friends need a fixed link to always get back to the island; can the invite link be reused for that? Show feedback when the copy icon is clicked.
6. Return screen: when the owner cares for a resident, their mood goes up by 10 (max 100); residents can remind the owner; add a mailbox. Limit care with energy, each care once a day; fill the screen with collapsible UI; colored-pencil, hand-drawn style.
7. Make the island bigger and draggable, and let it expand at 5 residents; birthdays with reminders; shops and coins with daily tasks; day and night; English by default with Chinese.
8. Make the daily tasks small, random, friendship-themed questions.
9. Big change: position it as a graduation yearbook (同学录). Everyone writes the owner a message when moving in; show the messages on a guestbook board; many more avatar options.
10. Let the owner reply to and heart each message; export a PDF yearbook in the same art style.

### Review, tests and CI

11. "I've implemented switching resident actions. First review it and tell me the two boundary cases most worth checking, and point me to the relevant code. Where the resident state logic needs fixing, give me hints first and I'll change it myself. Then add 3–5 meaningful tests to the whole project, prioritizing move-in data validation, isolation of residents between different islands, and a resident waving after being tapped and then returning to normal. Add GitHub Actions to the GitHub repo so the tests run on every push. Then walk through the whole experience: create an island, copy the link, make an avatar on a phone, the move-in animation, residents still there after a refresh, and being able to retry after a failed submit. Record the checks actually run and the parts not yet verified. Commit when done, and confirm the CI status of the latest commit."



### Deployment

1.2 "Deploy Little Island to a public URL. Pick a deployment environment that supports Node and persistent SQLite storage, and confirm the database file is saved somewhere still readable after a restart or redeploy. If the environment needs me to log in, open a paid service or authorize something, tell me exactly which step it's stuck on. After it's live, go through a real flow with the public link: create an island, copy the invite link, make an avatar and move in from another browser session, go back to the island and confirm the resident appears. Give me the actual deployment URL, the verification results, the start command and the names of the environment variables to configure; I'll use them to write the README myself. Confirm the GitHub repo is public and the latest CI passes, and check where README.md, prompt_log.md and REFLECTION.md should go. List a 60–90 second demo order, including the deployed web page, making an avatar on a phone, the move-in animation, and the resident action logic."
13. "First, my repo is public now. Second, I haven't used Railway before, but look through all of my cmu coding with AI work: have I used anything else? Have I used Render?"
14. "OK, Railway works." Then, after signing in to Railway myself: "Done." (Claude created the Railway project, volume and domain, ran the live flow, redeployed twice to check the data survived, and changed the start command to run `node` directly.)

### Portfolio

15. "Now add Little Island to the Projects section of my deployed Project 1 portfolio. First check the structure and visual style of the existing project cards. Keep the existing layout and add a Little Island project card with the project name, a one-line introduction, a real game screenshot as the thumbnail, and Live Demo and GitHub links. For the introduction you can use: 'An invite-only island where friends create tiny avatars, move in, and become part of a shared world.' After publishing, verify the new card shows on the portfolio page at desktop and phone widths and that both links open. Send me the portfolio page link, the game link and the GitHub link."


