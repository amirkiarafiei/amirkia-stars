---
name: update-stars
description: Update the Amirkia Stars page now. Reads the owner's public GitHub stars, writes a note for each new star, and publishes the result. Use when the user types /update-stars or asks to update, refresh or sync the stars. Do not use it for changes to the design, the topics or the code.
---

# Update the stars

Do the whole update from this computer, without questions. When the user starts this skill, they approve the commit and the push of `docs/data` to `main`. Run every command from the root of the repository. The rules in `AGENTS.md` apply.

## 1. Prepare

```bash
git branch --show-current
git status --short
git pull --rebase --autostash origin main
```

- If the branch is not `main`, stop and tell the user.
- If `docs/data` has changes that are not committed, stop and tell the user. Another update may be running.
- Leave all other uncommitted files alone.

## 2. Refresh the star list

```bash
node scripts/stars.mjs sync
node scripts/stars.mjs brief | head -n 1
```

`sync` reads only public stars, without a login. If it stops with an error, report the error and stop. Never use `--force`, `gh` or a token to read stars.

- `NOTHING TO DO`: every star has a note. Go to step 4.
- `WORK TO DO. 3 of …`: 3 stars need a note. Go to step 3.

## 3. Write the notes

```bash
node scripts/stars.mjs write 20 5 4
```

This starts Claude Code with Haiku on the owner's subscription. It takes 1 to 5 minutes, so give the command a time limit of 10 minutes, or run it in the background and wait for it. It prints the name and topic of each star that it finished.

- If stars are left, run it again, at most 5 times.
- If a star is refused twice, or if `claude` is missing or at its usage limit, write those notes yourself. Follow steps 3 and 4 of "Part B, the notes" in `AGENTS.md`. Run `node scripts/stars.mjs prompt` first to get the writing rules. Search the web at least once for each star.
- If you cannot write a note, leave that star. The next scheduled run tries again.

## 4. Check and publish

```bash
node scripts/stars.mjs status
git diff --stat -- docs/data
```

If `status` reports a problem that you cannot correct, do not commit. Report it. If `docs/data` has no changes, go to step 5. If not:

```bash
git add docs/data/stars.json docs/data/notes.json
git -c user.email=68641258+amirkiarafiei@users.noreply.github.com commit -m "Update stars" -- docs/data
```

Then push, as a command of its own:

```bash
git push origin main
```

If the push is refused because `main` has new commits, run `git pull --rebase --autostash origin main` once and push again. If the pull has a conflict, run `git rebase --abort`, stop, and tell the user. Never force a push.

## 5. Report

Answer in a few short lines:

- how many stars there are now, and how many were removed. Do not name removed stars: a removed repository can be private now.
- the name and topic of each star that got a note
- stars that still have no note, and why
- any new suggested topic for the owner
- whether the push worked. The page changes about one minute later: https://amirkiarafiei.github.io/amirkia-stars/
