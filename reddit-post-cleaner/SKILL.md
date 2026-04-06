---
name: reddit-post-cleaner
description: Bulk-delete Reddit posts while preserving ones matching protected keywords, using Playwright MCP. Use this skill whenever the user wants to delete Reddit posts, clean up their Reddit post history, remove old Reddit submissions, or purge Reddit activity. Also use when the user mentions deleting Reddit posts, Reddit privacy for posts, or clearing submission history.
---

# Reddit Post Cleaner

Bulk-delete Reddit posts from a user's profile using Playwright MCP, while preserving posts that match protected keywords.

## Prerequisites

- Playwright MCP plugin must be available
- Browser must be open and logged into Reddit
- User must be on their Reddit profile's **Posts** tab (e.g. `https://www.reddit.com/user/<username>/submitted/`)

If the browser isn't open or isn't on the right page, help the user get there first using `browser_navigate`.

## Workflow

### Step 1: Confirm protected keywords

Before doing anything destructive, ask the user what keywords to protect. Present defaults and wait for confirmation:

**Default protected keywords:** `amex`, `american express`, `referral`, `promo`, `sign up`, `signup`

Say something like:
> "Before I start deleting posts, I'll preserve any posts containing these keywords: **amex, american express, referral, promo, sign up, signup**. Want to add, remove, or change any of these? Or should I go ahead with these defaults?"

Do NOT proceed until the user confirms. They may want completely different keywords, no protection at all, or additional terms added.

### Step 2: Verify browser state

Take a snapshot of the current page to confirm:
1. The user is logged into Reddit
2. They're on their profile's Posts/Submitted tab
3. Posts are visible

If posts aren't showing, navigate to the Posts tab on the profile. On Reddit's new UI this is typically the "Posts" tab, or the URL path `/submitted/`.

### Step 3: Run the deletion script

Read the script from `scripts/delete_posts.js` (bundled with this skill). Before running it via `browser_run_code`, replace the `__PROTECTED_KEYWORDS__` placeholder with the actual keyword array from Step 1.

For example, if the user confirmed the defaults, the replacement would be:
```
['amex', 'american express', 'referral', 'promo', 'sign up', 'signup']
```

If the user said "no protection needed", use an empty array: `[]`

Run the script via `browser_run_code`.

### Step 4: Report results and handle pagination

The script returns a summary like:
```
Deleted: 8, Skipped (protected): 1, Errors: 0, Remaining: 2
```

Report this to the user. Then check if more posts need to be loaded:

- **If Remaining > 0 and all remaining are protected:** Done. Tell the user how many protected posts were kept.
- **If Remaining = 0 but the user had many posts:** Reddit lazy-loads posts. Scroll down to load more, then run the script again.
- **If there were errors:** Report them. Usually caused by UI timing issues. A re-run typically picks up where it left off.

To scroll and load more posts:
1. Use `browser_evaluate` to scroll to the bottom: `window.scrollTo(0, document.body.scrollHeight)`
2. Wait a few seconds for new posts to load
3. Take a snapshot to confirm new posts appeared
4. Run the script again

### Step 5: Repeat until done

Keep running rounds of scroll + delete until either:
- No new posts load after scrolling (you've reached the end)
- Only protected posts remain
- The user says to stop

After each round, report the cumulative totals so the user knows progress.

## How the script works

The script iterates through all visible "Open user actions" buttons on the page. For each post:
1. It reads the parent `<article>` element's text
2. Checks if any protected keyword appears in the text
3. If protected, skips it
4. If not protected, clicks the menu button, selects "Delete post", and confirms deletion
5. After each successful deletion, it restarts the loop because the DOM has changed

The script caps at 100 deletions per run to avoid infinite loops. Multiple runs handle larger histories.

## Differences from comment deletion

- Targets "Delete post" menu item instead of "Delete comment"
- Should be run from the Posts/Submitted tab, not the Comments tab
- Posts may include titles, images, and links — the keyword matching checks all visible text in the article element

## Troubleshooting

- **"Delete post" menu item not found:** Reddit may have changed their UI, or you might be on the Comments tab instead of Posts. Take a snapshot and verify the page. Also check if the menu item text differs (e.g., "Delete" vs "Delete post").
- **High error count:** Usually means popups or dialogs are interfering. Press Escape to dismiss and retry.
- **Posts not loading on scroll:** Reddit's lazy-loading can be inconsistent. Try waiting longer, or refreshing the page and starting from the top.
