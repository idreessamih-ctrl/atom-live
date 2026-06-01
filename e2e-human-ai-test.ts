import { chromium } from 'playwright';

async function run() {
  console.log('Starting E2E Human-AI Chat Test...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', msg => console.log('Browser Console:', msg.text()));
  page.on('response', resp => {
    if (resp.status() >= 400) {
      console.log('Error Response:', resp.url(), resp.status());
      resp.text().then(t => console.log('Body:', t)).catch(e => {});
    }
  });

  try {
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { timeout: 15000 });

    console.log('Switching to AI Chat tab...');
    await page.getByText('AI Chat', { exact: true }).first().click();

    console.log('Unchecking Plan button...');
    await page.getByText('Plan', { exact: true }).click();

    const prompt = `Navigate to http://localhost:3000/, let me know the title. Also take a screenshot and return it as markdown image. YOU MUST USE THE run_browser_test script tool with the exact exact JS to screenshot to base64.`;
    
    console.log('Typing prompt into chat...');
    await page.fill('textarea', prompt);
    await page.keyboard.press('Enter');

    console.log('Waiting for AI response...');
    // The chat appends messages. We wait for the assistant's reply containing base64 image or certain keywords
    await page.waitForFunction(() => {
      const msgs = Array.from(document.querySelectorAll('.prose'));
      if (msgs.length === 0) return false;
      const lastText = msgs[msgs.length - 1].textContent || '';
      const html = msgs[msgs.length - 1].innerHTML || '';
      return html.includes('data:image/png;base64,') || html.includes('title') || html.includes('error');
    }, { timeout: 60000 });

    const responseHTML = await page.evaluate(() => {
      const msgs = Array.from(document.querySelectorAll('.prose'));
      return msgs[msgs.length - 1].innerHTML;
    });

    console.log('AI Response HTML snapshot:');
    console.log(responseHTML.substring(0, 500) + '...');

    if (responseHTML.includes('data:image/png;base64,')) {
      console.log('✅ AI successfully took a screenshot and returned it!');
    } else {
      console.log('❌ AI failed to return a valid base64 screenshot.');
      process.exit(1);
    }
    
    console.log('Test completed successfully.');
  } catch (err: any) {
    if (page) {
       await page.screenshot({ path: 'error-screenshot.png' });
       console.log('HTML Dump:', await page.content());
    }
    console.error('Test failed:', err.message);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

run();
