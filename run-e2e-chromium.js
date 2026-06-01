import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

async function run() {
  console.log('=== E2E Chromium QA Audit Started ===');
  
  const artifactDir = '/root/.gemini/antigravity-cli/brain/a10dbf32-968b-497a-a43e-5128f5b1a1b4';
  if (!fs.existsSync(artifactDir)) {
    fs.mkdirSync(artifactDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();

  // Inject valid ATOM_API_KEY into localStorage for http://localhost:5173
  await page.addInitScript(key => {
    window.localStorage.setItem('ATOM_API_KEY', key);
  }, 'ed0331237175c10d5789fad392479986:678f30ba73b5ea8f0aa3c3568a421602813cb4ce0282e96fc4bc6efb6a4b55233b27f0a98b9c5f4fbd80a8e1faab08b230384653214eb4675103b33d6692a1abfd7585db898fb6b83df6da1fc3331344');

  const consoleLogs = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', msg => {
    const text = msg.text();
    console.log(`[Browser Console]: ${text}`);
    consoleLogs.push(text);
  });

  page.on('pageerror', err => {
    console.log(`[Browser PageError]: ${err.message}`);
    pageErrors.push(err.message);
  });

  page.on('requestfailed', req => {
    const errText = req.failure()?.errorText || 'failed';
    console.log(`[Browser RequestFailed]: ${req.url()} - ${errText}`);
    failedRequests.push(`${req.url()} - ${errText}`);
  });

  try {
    // 1. Page Load
    console.log('\nStep 1: Navigating to http://localhost:5173 ...');
    await page.goto('http://localhost:5173', { timeout: 15000, waitUntil: 'networkidle' });
    
    const title = await page.title();
    console.log(`Page Loaded. Title: "${title}"`);
    
    const landingScreenshot = path.join(artifactDir, 'landing_page.png');
    await page.screenshot({ path: landingScreenshot });
    console.log(`Saved landing page screenshot to ${landingScreenshot}`);

    // Check for login/setup page
    console.log('\nChecking for setup/login page...');
    const hasPasswordInput = await page.locator('input[type="password"]').count() > 0;
    if (hasPasswordInput) {
      console.log('Setup/login page is visible.');
      const setupScreenshot = path.join(artifactDir, 'setup_page.png');
      await page.screenshot({ path: setupScreenshot });
    }

    // 2. Navigation & Layout Checks
    const navItems = [
      { text: 'Dashboard', urlSuffix: '/' },
      { text: 'Workspace', urlSuffix: '/ide' },
      { text: 'Roadmap', urlSuffix: '/roadmap' },
      { text: 'Terminal', urlSuffix: '/terminal' },
      { text: 'GitHub', urlSuffix: '/github' },
      { text: 'Monitoring', urlSuffix: '/monitoring' },
      { text: 'Secrets', urlSuffix: '/secrets' },
      { text: 'Settings', urlSuffix: '/settings' }
    ];

    for (const item of navItems) {
      console.log(`\nNavigating to ${item.text}...`);
      try {
        const link = page.locator(`a:has-text("${item.text}")`).first();
        if (await link.count() > 0) {
          await link.click();
          await page.waitForTimeout(1500);
          console.log(`Current URL: ${page.url()}`);
          
          const screenshotPath = path.join(artifactDir, `nav_${item.text.toLowerCase()}.png`);
          await page.screenshot({ path: screenshotPath });
          console.log(`Saved ${item.text} screenshot to ${screenshotPath}`);
        } else {
          console.log(`Nav link for "${item.text}" not found directly. Trying direct URL navigation.`);
          await page.goto(`http://localhost:5173${item.urlSuffix}`, { timeout: 10000, waitUntil: 'networkidle' });
          await page.waitForTimeout(1500);
          
          const screenshotPath = path.join(artifactDir, `nav_${item.text.toLowerCase()}_direct.png`);
          await page.screenshot({ path: screenshotPath });
          console.log(`Saved direct ${item.text} screenshot to ${screenshotPath}`);
        }
      } catch (err) {
        console.log(`Failed to navigate to ${item.text}: ${err.message}`);
      }
    }

    // 6. Error States (404 page)
    console.log('\nStep 6: Navigating to http://localhost:5173/nonexistent for 404 test...');
    try {
      await page.goto('http://localhost:5173/nonexistent', { timeout: 10000, waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      const screenshot404 = path.join(artifactDir, '404_page.png');
      await page.screenshot({ path: screenshot404 });
      console.log(`Saved 404 page screenshot to ${screenshot404}`);
    } catch (err) {
      console.log(`Failed to navigate to 404 page: ${err.message}`);
    }

  } catch (err) {
    console.error('General failure in Playwright script:', err);
  } finally {
    await browser.close();
    console.log('\n=== E2E Chromium QA Audit Finished ===');
    
    // Save report json
    const report = {
      consoleLogs,
      pageErrors,
      failedRequests
    };
    fs.writeFileSync(path.join(artifactDir, 'e2e_report.json'), JSON.stringify(report, null, 2));
    console.log(`Saved JSON E2E report to ${path.join(artifactDir, 'e2e_report.json')}`);
  }
}

run();
