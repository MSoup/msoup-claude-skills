---
name: reddit-comment-cleaner
description: Bulk-delete Reddit comments while preserving ones matching protected keywords, using Playwright MCP. Use this skill whenever the user wants to delete Reddit comments, clean up their Reddit comment history, remove old Reddit comments, or purge Reddit activity. Also use when the user mentions Reddit cleanup, Reddit privacy, or clearing comment history.
---

# Reddit Comment Cleaner

Bulk-delete Reddit comments from a user's profile using Playwright MCP, while preserving comments that match protected keywords.

## Prerequisites

- Playwright MCP plugin must be available
- Browser must be open and logged into Reddit
- User must be on their Reddit profile page (e.g. `https://www.reddit.com/user/<username>/`)

If the browser isn't open or isn't on the right page, help the user get there first using `browser_navigate`.

## Workflow

### Step 1: Confirm protected keywords

Before doing anything destructive, ask the user what keywords to protect. Present defaults and wait for confirmation:

**Default protected keywords:** `amex`, `american express`, `referral`, `promo`, `sign up`, `signup`

Say something like:
> "Before I start deleting, I'll preserve any comments containing these keywords: **amex, american express, referral, promo, sign up, signup**. Want to add, remove, or change any of these? Or should I go ahead with these defaults?"

Do NOT proceed until the user confirms. They may want completely different keywords, no protection at all, or additional terms added.

### Step 2: Verify browser state

Take a snapshot of the current page to confirm:
1. The user is logged into Reddit
2. They're on their profile page
3. Comments are visible

If comments aren't showing, navigate to the Comments tab on the profile page.

### Step 3: Run the deletion script

Read the script from `scripts/delete_comments.js` (bundled with this skill). Before running it via `browser_run_code`, replace the `__PROTECTED_KEYWORDS__` placeholder with the actual keyword array from Step 1.

For example, if the user confirmed the defaults, the replacement would be:
```
['amex', 'american express', 'referral', 'promo', 'sign up', 'signup']
```

If the user said "no protection needed", use an empty array: `[]`

Run the script via `browser_run_code`.

### Step 4: Report results and handle pagination

The script returns a summary like:
```
Deleted: 15, Skipped (protected): 3, Errors: 0, Remaining: 2
```

Report this to the user. Then check if more comments need to be loaded:

- **If Remaining > 0 and all remaining are protected:** Done. Tell the user how many protected comments were kept.
- **If Remaining = 0 but the user had many comments:** Reddit lazy-loads comments. Scroll down to load more, then run the script again.
- **If there were errors:** Report them. Usually caused by UI timing issues. A re-run typically picks up where it left off.

To scroll and load more comments:
1. Use `browser_evaluate` to scroll to the bottom: `window.scrollTo(0, document.body.scrollHeight)`
2. Wait a few seconds for new comments to load
3. Take a snapshot to confirm new comments appeared
4. Run the script again

### Step 5: Repeat until done

Keep running rounds of scroll + delete until either:
- No new comments load after scrolling (you've reached the end)
- Only protected comments remain
- The user says to stop

After each round, report the cumulative totals so the user knows progress.

## How the script works

The script iterates through all visible "Open user actions" buttons on the page. For each comment:
1. It reads the parent `<article>` element's text
2. Checks if any protected keyword appears in the text
3. If protected, skips it
4. If not protected, clicks the menu button, selects "Delete comment", and confirms deletion
5. After each successful deletion, it restarts the loop because the DOM has changed

The script caps at 100 deletions per run to avoid infinite loops. Multiple runs handle larger histories.

## Troubleshooting

- **"Delete comment" menu item not found:** Reddit may have changed their UI. Take a snapshot and inspect the menu structure.
- **High error count:** Usually means popups or dialogs are interfering. Press Escape to dismiss and retry.
- **Comments not loading on scroll:** Reddit's lazy-loading can be inconsistent. Try waiting longer, or refreshing the page and starting from the top.
