async (page) => {
  const protectedKeywords = __PROTECTED_KEYWORDS__;
  let deleted = 0;
  let skipped = 0;
  let errors = 0;

  for (let round = 0; round < 100; round++) {
    const buttons = await page.getByRole('button', { name: 'Open user actions' }).all();
    if (buttons.length === 0) break;

    let deletedThisRound = false;

    for (const button of buttons) {
      try {
        const article = await button.evaluate(el => {
          let node = el;
          while (node && node.tagName !== 'ARTICLE') node = node.parentElement;
          return node ? node.innerText : '';
        });

        const articleLower = article.toLowerCase();
        const isProtected = protectedKeywords.some(kw => articleLower.includes(kw));

        if (isProtected) {
          skipped++;
          continue;
        }

        await button.click();
        await page.waitForTimeout(500);

        const deleteMenuItem = page.getByRole('menuitem', { name: 'Delete comment' });
        if (await deleteMenuItem.isVisible({ timeout: 2000 })) {
          await deleteMenuItem.click();
          await page.waitForTimeout(500);

          const confirmButton = page.getByRole('button', { name: 'Delete', exact: true });
          if (await confirmButton.isVisible({ timeout: 2000 })) {
            await confirmButton.click();
            await page.waitForTimeout(1500);
            deleted++;
            deletedThisRound = true;
            break; // DOM changed, restart loop
          }
        }
      } catch (e) {
        errors++;
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    }

    if (!deletedThisRound) break;
  }

  const remaining = await page.getByRole('button', { name: 'Open user actions' }).count();
  return `Deleted: ${deleted}, Skipped (protected): ${skipped}, Errors: ${errors}, Remaining: ${remaining}`;
}
