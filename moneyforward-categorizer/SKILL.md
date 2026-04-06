---
name: moneyforward-categorizer
description: Categorize and register MoneyForward accounting transactions from linked services (Mercari, Amex, etc.). Use this skill whenever the user wants to categorize MoneyForward transactions, process accounting entries, do bookkeeping for their Mercari/Amex purchases, register journal entries on MoneyForward, or mentions 仕訳, 勘定科目, 一括登録, or MoneyForward in a bookkeeping context. Also use when user says things like "categorize my transactions", "do my accounting", "process my Mercari purchases", or "register my Amex expenses".
---

# MoneyForward Transaction Categorizer

Automates categorizing and bulk-registering transactions on MoneyForward Cloud (確定申告) from linked services like Mercari and Amex.

## Prerequisites

- Playwright MCP must be available
- Chrome must be closed (Playwright needs to launch it)
- User must be logged into MoneyForward (session persists in Chrome profile)

## Workflow Overview

1. Close Chrome if running, then navigate to the MoneyForward page
2. Load all pending transactions
3. Scan descriptions and assign categories using rules below
4. Change incorrect categories via automated script
5. Select all and 一括登録 (bulk register)
6. Repeat until no pending transactions remain

## Step 1: Navigate

Ask the user which linked service to process. Default is Mercari.

Use this base URL (swap the `account_id_hash` parameter to change linked service):

```
https://accounting.moneyforward.com/transaction_journals?search_form[asset_acts][recognized_at_from]=2026/01/01&search_form[asset_acts][recognized_at_to]=2026/12/31&search_form[asset_acts][account_id_hash]=<HASH>&search_form[asset_acts][order]=asc
```

If the user provides a full URL, use that instead. Navigate with `browser_navigate`.

## Step 2: Categorization Rules

The user runs a resale business (primarily One Piece cards/merch on Mercari). Business income comes through WISE (not connected to MoneyForward), so 事業主借 entries are NOT business income — skip them.

### Default Rule
Everything purchased on Mercari is assumed to be resale inventory → **仕入高**

The user will manually undo personal purchases afterward — it's faster than adding resale items one by one.

### Exceptions by Description Pattern

| Category | When to apply | Example patterns |
|----------|--------------|-----------------|
| **事業主貸** | Personal food/drink, groceries, convenience stores | マクドナルド, オオゼキ, セブンイレブン, ローソン, ファミリーマート, スターバックス, ドトール, TOKI SEVEN TEA, 吉野家, すき家, 松屋, CoCo壱 |
| **通信費** | Phone/internet bills | ＫＤＤＩ, ａｕ, ＵＱ, 電話利用料 |
| **消耗品費** | Office equipment/supplies | Anker, ANKE, TP-Link, USB, Wi-Fi, 充電器 |
| **研修採用費** | Education, exams, certifications | ＪＰＴ, 日本語能力試験, JLPT |
| **事業主借** | SKIP — do not change these | (Mercari balance adjustments, not income) |

### Amex-Specific Rules

When processing Amex transactions, additional logic applies:

| Category | When to apply |
|----------|--------------|
| **会議費** | Restaurants/cafes where amount is 2,000~5,000 yen (business meetings) |
| **事業主貸** | Restaurants under 2,000 yen (personal meals) |
| **接待交際費** | Restaurants over 5,000 yen (client entertainment) — flag for user review |
| **消耗品費** | Amazon purchases that look like office supplies |
| **仕入高** | Amazon purchases that look like resale inventory |

For Amex, if a transaction is ambiguous, flag it to the user rather than guessing.

### Adding New Rules

The user may teach you new patterns during the session. When they correct a categorization, apply that correction to all similar items and remember it for the rest of the session.

## Step 3: Automated Category Changing

Use `browser_run_code` for efficiency. This is the core automation script pattern:

```javascript
async (page) => {
  const forms = await page.locator('form').all();
  let changed = 0;

  async function changeCategory(formIndex, targetName) {
    const form = forms[formIndex];
    const cells = await form.locator('td').all();
    const catBtn = cells[5].locator('button').first();
    const currentCat = (await catBtn.textContent()).replace('algorithm ', '').trim();
    if (currentCat === targetName) return;

    await catBtn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await catBtn.click();
    await page.waitForTimeout(400);
    // Type in the dropdown search box to filter options
    await page.keyboard.type(targetName);
    await page.waitForTimeout(300);

    const option = page.locator('[role="option"]')
      .filter({ hasText: new RegExp('^\\s*' + targetName + '\\s*$') });
    if (await option.count() > 0) {
      await option.last().click();
      changed++;
    } else {
      await page.keyboard.press('Escape');
    }
    await page.waitForTimeout(250);
  }

  // ... call changeCategory(index, target) for each item needing change
  return `Changed: ${changed}`;
}
```

### Important Implementation Notes

- **Use `page.waitForTimeout()`** — `setTimeout` is NOT available in Playwright's execution context
- **Press Escape between dropdowns** — A click-blocker overlay appears when a dropdown is open. If a click fails, press Escape first.
- **Process in batches of ~20** — Avoids timeouts on large sets. The script above handles up to 20 reliably.
- **Scan first, then change** — Run a scan script first to identify which indices need changing, then run the change script with those specific indices.
- **Handle errors gracefully** — Wrap each `changeCategory` call in try/catch; on error, press Escape and continue.

### Scan Script Pattern

Run this first to see what needs changing:

```javascript
async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const forms = await page.locator('form').all();
  const results = [];

  for (let i = 0; i < forms.length; i++) {
    const form = forms[i];
    const cells = await form.locator('td').all();
    if (cells.length < 6) continue;
    const descInput = cells[4].locator('input, textarea').first();
    if (!(await descInput.count())) continue;
    const description = await descInput.inputValue();
    if (!description || description.length < 3) continue;
    const catBtn = cells[5].locator('button').first();
    if (!(await catBtn.count())) continue;
    const currentCat = (await catBtn.textContent()).replace('algorithm ', '').trim();

    // Apply categorization rules here
    let target = '仕入高'; // default
    // ... add exception patterns ...

    if (currentCat !== target && currentCat !== '事業主借') {
      results.push(`[${i}] "${description.substring(0,45)}" : ${currentCat} → ${target}`);
    }
  }
  return results.length === 0
    ? 'ALL DONE!'
    : `Need to change (${results.length}):\n${results.join('\n')}`;
}
```

## Step 4: Bulk Register

After all categories are set:

```javascript
async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const headerCheckbox = page.locator('thead').locator('input[type="checkbox"]').first();
  await headerCheckbox.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await headerCheckbox.click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '一括登録' }).click();
  await page.waitForTimeout(500);
  return 'Selected all and clicked 一括登録';
}
```

Then handle the confirmation dialog:
```
browser_handle_dialog → accept: true
```

## Step 5: Load More and Repeat

After registering, check for more transactions:

```javascript
async (page) => {
  await page.waitForTimeout(2000);
  const btn = page.getByRole('button', { name: '続きを表示' });
  const hasMore = await btn.isVisible();
  return `Has more: ${hasMore}`;
}
```

If "続きを表示" exists, click it to load the next batch, then repeat from Step 3.

When there are no more pending transactions, the page shows: **未仕訳の入出金はありません。**

## Step 6: Summary

After all transactions are processed, provide a summary to the user:
- Total transactions registered
- Breakdown by category (how many 仕入高, 事業主貸, 通信費, etc.)
- Any items that were flagged for manual review
- Remind the user to check for personal purchases they need to reclassify

## Combining Scan + Fix + Register (Efficient Pattern)

For maximum efficiency, combine scan, fix, and register into fewer round trips. This pattern processes an entire loaded batch:

```javascript
async (page) => {
  const forms = await page.locator('form').all();
  let changed = 0;

  async function changeCategory(formIndex, targetName) {
    // ... same as above ...
  }

  for (let i = 0; i < forms.length; i++) {
    const form = forms[i];
    const cells = await form.locator('td').all();
    if (cells.length < 6) continue;
    const descInput = cells[4].locator('input, textarea').first();
    if (!(await descInput.count())) continue;
    const description = await descInput.inputValue();
    if (!description || description.length < 3) continue;
    const catBtn = cells[5].locator('button').first();
    if (!(await catBtn.count())) continue;
    const currentCat = (await catBtn.textContent()).replace('algorithm ', '').trim();

    let target = '仕入高';
    if (description.includes('マクドナルド') || description.includes('オオゼキ') ||
        description.includes('セブンイレブン') || description.includes('ローソン') ||
        description.includes('ＴＯＫＩ') || description.includes('スターバックス') ||
        description.includes('ドトール') || description.includes('ファミリーマート') ||
        description.includes('吉野家') || description.includes('すき家') ||
        description.includes('松屋') || description.includes('CoCo')) target = '事業主貸';
    else if (description.includes('ＫＤＤＩ') || description.includes('ａｕ') ||
             description.includes('ＵＱ')) target = '通信費';
    else if (description.includes('ANKE') || description.includes('Anker') ||
             description.includes('TP-Link')) target = '消耗品費';
    else if (description.includes('ＪＰＴ') || description.includes('日本語能力試験'))
        target = '研修採用費';

    if (currentCat !== target && currentCat !== '事業主借') {
      try { await changeCategory(i, target); }
      catch (e) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    }
  }
  return `Processed ${forms.length} forms, changed ${changed}`;
}
```

For Amex, add amount-based restaurant logic by also reading the amount cell:
```javascript
const amountText = (await cells[3].locator('input').first().inputValue()).replace(/[^0-9-]/g, '');
const amount = Math.abs(parseInt(amountText));
// Then use amount + description to determine category
```
