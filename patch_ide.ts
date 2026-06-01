import fs from 'fs';

let content = fs.readFileSync('src/components/IDEWorkspace.tsx', 'utf-8');

const search = `                <div className="flex-1 scale-[0.75] origin-top-left w-[133%] h-[133%] overflow-auto border border-gray-200 pointer-events-none">
                  {/* We render the actual Dashboard here to give them a real preview. */}
                  <Dashboard />
                </div>`;

const replacement = `                <div className="flex-1 scale-[0.75] origin-top-left w-[133%] h-[133%] overflow-auto border border-gray-200 pointer-events-auto bg-white">
                  <iframe src="http://109.199.106.147" className="w-full h-full border-none" title="Testing Browser" />
                </div>`;

content = content.replace(search, replacement);

const search2 = `import Dashboard from './Dashboard';`;
const replacement2 = `import Dashboard from './Dashboard';`; // kept for compatibility if it breaks

fs.writeFileSync('src/components/IDEWorkspace.tsx', content, 'utf-8');
console.log("SUCCESS IDEWorkspace");
