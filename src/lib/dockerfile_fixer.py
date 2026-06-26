#!/usr/bin/env python3
"""Dockerfile Fixer — validates COPY paths, auto-generates missing config files."""
import sys, os, re

TS_CONFIG_TEMPLATE = """{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "resolveJsonModule": true,
    "declaration": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
"""

def fix_dockerfile(project_dir):
    dockerfile_path = os.path.join(project_dir, "Dockerfile")
    if not os.path.exists(dockerfile_path):
        print(f"Dockerfile not found at {dockerfile_path}")
        return False
    
    with open(dockerfile_path) as f:
        content = f.read()
    
    # Collect all files in project directory
    all_files = set()
    for root, dirs, files in os.walk(project_dir):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist")]
        for fname in files:
            rel = os.path.relpath(os.path.join(root, fname), project_dir)
            all_files.add(rel)
            all_files.add("./" + rel)
            all_files.add(fname)
    
    # Check for missing config files referenced in COPY
    referenced_configs = []
    for line in content.split('\n'):
        m = re.match(r'(COPY|ADD)\s+', line.strip(), re.IGNORECASE)
        if m:
            parts = line.strip().split()
            if len(parts) >= 3:
                src = parts[1].lstrip('./')
                if src in ('tsconfig.json', 'package.json', '.env.example'):
                    full_path = os.path.join(project_dir, src)
                    if not os.path.exists(full_path):
                        referenced_configs.append(src)
    
    # Auto-generate missing configs
    for cfg in referenced_configs:
        cfg_path = os.path.join(project_dir, cfg)
        if cfg == 'tsconfig.json' and not os.path.exists(cfg_path):
            with open(cfg_path, 'w') as f:
                f.write(TS_CONFIG_TEMPLATE)
            print(f"GENERATED: {cfg}")
            all_files.add(cfg)
            all_files.add('./' + cfg)
    
    fixed = 0
    lines = content.split('\n')
    new_lines = []
    
    for line in lines:
        stripped = line.strip()
        m = re.match(r'(COPY|ADD)\s+', stripped, re.IGNORECASE)
        if m:
            parts = stripped.split()
            if len(parts) >= 3:
                src = parts[1]
                if src.startswith('/'):
                    basename = os.path.basename(src)
                    if basename in all_files:
                        parts[1] = './' + basename
                        indent = line[:len(line) - len(line.lstrip())]
                        new_line = indent + ' '.join(parts)
                        new_lines.append(new_line)
                        print(f"FIXED: {stripped.strip()} -> {new_line.strip()}")
                        fixed += 1
                        continue
                elif not src.startswith('.') and not src.startswith('$') and '/' not in src:
                    if src in all_files or ('./' + src) in all_files:
                        parts[1] = './' + src
                        indent = line[:len(line) - len(line.lstrip())]
                        new_line = indent + ' '.join(parts)
                        new_lines.append(new_line)
                        print(f"FIXED: {stripped.strip()} -> {new_line.strip()}")
                        fixed += 1
                        continue
        
        new_lines.append(line)
    
    if fixed > 0:
        with open(dockerfile_path, 'w') as f:
            f.write('\n'.join(new_lines))
        print(f"Fixed {fixed} COPY path(s) in {dockerfile_path}")
    
    return True

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: dockerfile_fixer.py <project_dir>")
        sys.exit(1)
    fix_dockerfile(sys.argv[1])
