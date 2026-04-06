# Claude Code Skills

A collection of custom [Claude Code](https://docs.anthropic.com/en/docs/claude-code) skills for automating repetitive browser-based workflows.

## Prerequisites

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) CLI
- [Playwright MCP](https://github.com/anthropics/claude-code-plugins) plugin — all skills in this repo use browser automation via Playwright

## Skills

### moneyforward-categorizer

Automates categorizing and bulk-registering accounting transactions on [MoneyForward Cloud](https://accounting.moneyforward.com/) (確定申告). Designed for sole proprietors running a resale business who need to process large batches of transactions from linked services like Mercari and Amex.

- Scans transaction descriptions and assigns categories (仕入高, 事業主貸, 通信費, 消耗品費, etc.)
- Uses efficient batch scripts to change category dropdowns
- Bulk registers entries via 一括登録
- Handles pagination automatically

### reddit-comment-cleaner

Bulk-deletes Reddit comments from your profile while preserving ones matching protected keywords (e.g., referral links you want to keep).

- Configurable keyword protection
- Handles Reddit's lazy-loading pagination
- Reports progress after each round

### reddit-post-cleaner

Same as above but for Reddit posts/submissions.

## Installation

Clone this repo into your Claude Code personal skills directory:

```bash
git clone <repo-url> ~/.claude/skills
```

Or if you already have a `~/.claude/skills` directory, clone elsewhere and copy the skill folders in.

## Usage

Skills are automatically discovered by Claude Code. Just describe what you want to do in natural language:

- *"Categorize my Mercari transactions on MoneyForward"*
- *"Delete my Reddit comments except the Amex ones"*
- *"Clean up my Reddit post history"*
