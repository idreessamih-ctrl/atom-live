# M7d: E2E Human-Like Browser Test — Atom IDE Frontend

## Target
http://109.199.106.147:5173

## Instructions
You are a human QA tester. Open the browser, navigate to the app, and test EVERYTHING as a real user would — clicks, typing, navigation. For each bug found, fix it immediately before continuing.

## Test Plan — Execute In Order

### 1. Page Load
- Navigate to http://109.199.106.147:5173
- Check: Does the page load? Any console errors?
- Check: Is the title "Atom IDE | Agentic Workspace"?
- Screenshot the landing page

### 2. Navigation
- Find and click every navigation link: Dashboard, Workspace, Roadmap, Terminal, GitHub, Monitoring, Secrets, Settings
- Does each route load without errors?
- Does the URL change for each route?
- Check for broken links, 404s, blank pages

### 3. Auth & Setup (if applicable)
- Is there a login/setup page?
- Can you enter credentials?
- Does form validation work?

### 4. Dashboard
- Navigate to Dashboard
- Check: Are cards/widgets rendering?
- Any layout broken (overlapping, overflow, misaligned)?

### 5. Interactive Elements
- Click buttons — do they respond?
- Fill text inputs — do they accept input?
- Toggle switches/checkboxes — do they work?
- Open dropdowns/modals — do they render correctly?

### 6. Error States
- Navigate to http://109.199.106.147:5173/nonexistent
- Check: Does it show a proper 404 or handle gracefully?

### 7. Console & Network
- Check browser console for errors (red lines)
- Check network tab for failed requests
- Fix any API call failures

## For Every Bug Found
1. Take a screenshot
2. Read the relevant source file
3. Fix it
4. Reload the page and verify the fix
5. Continue to next test

## Report
When done, list every bug found and whether it was fixed.
