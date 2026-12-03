# Reflection — Little Island

<!-- DRAFT built from what happened in the project. Rewrite it in your own voice and fill in the [brackets] before submitting. Delete this comment. -->

## From a toy to a yearbook

Little Island started as a small toy: create an island, share a link, and friends move in as little residents who wander around. The first versions worked, but playtesting showed me what was missing: [what you noticed when you or friends played the early version]. That is why I repositioned it as a graduation yearbook, like the autograph books friends pass around before going separate ways. The guestbook became the center of the game, and every friend now has to leave the owner a message to move in. Most of the work after that, like signatures, the owner's replies and hearts, and the printable yearbook, followed from that one decision.

A few early design choices held up well. The owner is simply the device that created the island, so there are no accounts. Invite links are single use and then turn into each friend's personal way back. These rules were mine; turning them into tokens, hashes and permission checks was where Claude helped most.


What worked best was asking for evidence instead of reassurance. When I asked for tests, Claude also broke the code on purpose to show that each test fails when its bug comes back. When I asked for a walkthrough of the real experience, it found problems I had not seen: a failed submit showed the browser's raw "Failed to fetch", the avatar maker's buttons were too small to tap on a phone, and a friend's own resident lands off-screen about half the time after moving in. The first two were fixed; the third is still open and is the first thing I would improve, together with a real move-in animation.

The resident action switching is a good example of what I learned about ownership. I thought I had implemented it, but my changes were never committed: for many rounds my local repo still sat at its first commit, and the GitHub repo was private by default, so the review could not find my code. In the end Claude designed and wrote the action state machine (idle, walk, sleep, wave and cheer, all switched by one `setAction()` function) at my request, and I reviewed and tested it. [What would you do differently? For example, committing after every working step, or writing a first version yourself before asking for a design.]


Deploying taught me that "it runs on my computer" leaves out storage. Render, which I used for my Tarot app, has no persistent disk on the free tier, so every island would disappear on each restart. I chose Railway because its free plan includes a small volume, and I checked persistence by redeploying twice and confirming the island, the resident and the guestbook message were still there. One redeploy was marked "Crashed" even though nothing was lost: `npm start` reported the normal stop signal as an error, so the start command now runs `node` directly. The steps an agent cannot do for me were signing in to Railway, making the repo public and pushing from GitHub Desktop.
