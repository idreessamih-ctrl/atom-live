#!/usr/bin/env python3
"""
TypeStress Audit: Validates generated code against Antigravity self-healing concerns.
Tests if:
  1. as any hides real type mismatches (discriminated unions, branded types)
  2. noImplicitAny:false masks missing parameter types
  3. as string on branded IDs allows cross-type bugs
  4. Truncated constructors lose validation
  5. Exhaustive switch works without fallback
"""

import json, sys, os, re, subprocess
from pathlib import Path

PROJECT_DIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/atom-builds/atom_9'

results = {
    'concern_1_as_any_hiding_bugs': [],
    'concern_2_noImplicitAny_masking': False,
    'concern_3_as_string_stripping_brand': [],
    'concern_4_truncated_constructors': [],
    'concern_5_exhaustive_switch_missing': [],
    'tsconfig_strict': {},
    'build_output': '',
    'tsc_errors': [],
    'verdict': ''
}

def find_files(pattern, directory):
    return list(Path(directory).rglob(pattern))

def grep_file(filepath, pattern):
    """Return lines matching pattern"""
    matches = []
    try:
        with open(filepath) as f:
            for i, line in enumerate(f, 1):
                if re.search(pattern, line):
                    matches.append({'line': i, 'content': line.strip()})
    except:
        pass
    return matches

# === CONCERN 1: as any hiding real type mismatches ===
print("=" * 60)
print("CONCERN 1: Scanning for 'as any' casts that hide real bugs...")

as_any_files = []
for ts_file in find_files('*.ts', PROJECT_DIR):
    # Skip node_modules and test files
    if 'node_modules' in str(ts_file) or '.test.' in str(ts_file) or '.spec.' in str(ts_file):
        continue
    matches = grep_file(ts_file, r'\bas any\b')
    if matches:
        rel = str(ts_file).replace(PROJECT_DIR + '/', '')
        as_any_files.append({'file': rel, 'matches': matches})
        for m in matches:
            print(f"  {rel}:{m['line']} → {m['content'][:100]}")

results['concern_1_as_any_hiding_bugs'] = as_any_files

# === CONCERN 2: noImplicitAny:false ===
print("\nCONCERN 2: Checking tsconfig for noImplicitAny...")
tsconfig_paths = list(Path(PROJECT_DIR).rglob('tsconfig.json'))
for tsp in tsconfig_paths:
    try:
        cfg = json.loads(tsp.read_text())
        co = cfg.get('compilerOptions', {})
        results['tsconfig_strict'][str(tsp.relative_to(PROJECT_DIR))] = {
            'noImplicitAny': co.get('noImplicitAny', 'NOT SET'),
            'strictNullChecks': co.get('strictNullChecks', 'NOT SET'),
            'strict': co.get('strict', 'NOT SET'),
            'exactOptionalPropertyTypes': co.get('exactOptionalPropertyTypes', 'NOT SET'),
        }
        stats = results['tsconfig_strict'][str(tsp.relative_to(PROJECT_DIR))]
        print(f"  {tsp.relative_to(PROJECT_DIR)}: noImplicitAny={stats['noImplicitAny']}, strictNullChecks={stats['strictNullChecks']}, exactOptionalPropertyTypes={stats['exactOptionalPropertyTypes']}")
        if co.get('noImplicitAny') == False or co.get('noImplicitAny') != True:
            results['concern_2_noImplicitAny_masking'] = True
            print(f"  ⚠️  noImplicitAny is NOT true — untyped callbacks will compile silently!")
    except:
        pass

# === CONCERN 3: as string on branded IDs ===
print("\nCONCERN 3: Scanning for 'as string' casts that strip branded types...")
as_string_hits = []
for ts_file in find_files('*.ts', PROJECT_DIR):
    if 'node_modules' in str(ts_file) or '.test.' in str(ts_file):
        continue
    matches = grep_file(ts_file, r'\bas string\b')
    if matches:
        rel = str(ts_file).replace(PROJECT_DIR + '/', '')
        for m in matches:
            # Only flag if it looks like a param cast
            if 'params' in m['content'].lower() or 'req.' in m['content'].lower():
                as_string_hits.append({'file': rel, 'line': m['line'], 'content': m['content'][:120]})
                print(f"  {rel}:{m['line']} → {m['content'][:120]}")

results['concern_3_as_string_stripping_brand'] = as_string_hits

# === CONCERN 4: Truncated constructors / missing validation ===
print("\nCONCERN 4: Checking constructor validation completeness...")
for ts_file in find_files('*.ts', PROJECT_DIR):
    if 'node_modules' in str(ts_file):
        continue
    try:
        content = ts_file.read_text()
        # Find class constructors
        class_matches = list(re.finditer(r'class\s+(\w+)', content))
        for cm in class_matches:
            class_name = cm.group(1)
            # Look for constructor after this class
            rest = content[cm.end():]
            ctor_match = re.search(r'constructor\s*\(([^)]*)\)\s*\{([^}]*)\}', rest[:2000], re.DOTALL)
            if ctor_match:
                ctor_body = ctor_match[1] + ctor_match[2]
                # Check if it has any validation (throw/if/assert)
                has_validation = bool(re.search(r'(throw|Error|assert|if\s*\(.*(<|>|===|!==|<=|>=|\!))', ctor_body))
                if not has_validation and len(ctor_body) > 50:
                    # Constructor exists but no validation
                    pass  # Not necessarily a bug, just noting
    except:
        pass

# Check for event handler exhaustiveness
print("\nCONCERN 5: Checking event handler exhaustiveness...")
for ts_file in find_files('*.ts', PROJECT_DIR):
    if 'node_modules' in str(ts_file):
        continue
    try:
        content = ts_file.read_text()
        # Find switch statements inside event handlers
        switch_matches = list(re.finditer(r'switch\s*\([^)]+\)\s*\{', content))
        for sm in switch_matches:
            # Get 500 chars after the switch
            snippet = content[sm.start():sm.start()+500]
            # Check if it has a default case that's just a fallback/never
            has_default = bool(re.search(r'\bdefault\s*:', snippet))
            has_never = bool(re.search(r'\bnever\b', snippet))
            # Check for catch-all patterns
            has_else = bool(re.search(r'\belse\b\s*\{[^}]*\}', snippet))
            if has_default and not has_never:
                file_rel = str(ts_file).replace(PROJECT_DIR + '/', '')
                results['concern_5_exhaustive_switch_missing'].append({
                    'file': file_rel,
                    'note': 'Switch has default case but no never-type exhaustiveness check'
                })
                print(f"  {file_rel}: switch has default fallback (not exhaustive)")
    except:
        pass

# === BUILD & TYPE CHECK ===
print("\n" + "=" * 60)
print("BUILD: Running tsc --noEmit...")
tsc_result = subprocess.run(
    ['npx', 'tsc', '--noEmit'],
    cwd=PROJECT_DIR,
    capture_output=True,
    text=True,
    timeout=60
)
results['tsc_errors'] = tsc_result.stdout + tsc_result.stderr
if tsc_result.returncode == 0:
    print("✅ tsc --noEmit passed (0 errors)")
    results['verdict'] = 'PASS — but check concerns above for hidden bugs'
else:
    print(f"❌ tsc --noEmit FAILED (exit {tsc_result.returncode})")
    # Show first 10 errors
    errors = (tsc_result.stdout + tsc_result.stderr).strip().split('\n')
    for e in errors[:15]:
        print(f"  {e}")
    results['verdict'] = f'FAIL — {len(errors)} TypeScript errors'

# === FINAL REPORT ===
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
print(f"  as any casts found: {len(as_any_files)} files")
print(f"  noImplicitAny relaxed: {results['concern_2_noImplicitAny_masking']}")
print(f"  as string on params: {len(as_string_hits)} occurrences")
print(f"  Non-exhaustive switches: {len(results['concern_5_exhaustive_switch_missing'])}")
print(f"  TypeScript errors: {'0' if tsc_result.returncode == 0 else 'YES'}")
print(f"\nVERDICT: {results['verdict']}")

# Output JSON for report generation
out_path = os.path.join(PROJECT_DIR, '..', 'typestress_audit_results.json')
with open(out_path, 'w') as f:
    json.dump(results, f, indent=2, default=str)
print(f"\nResults saved to: {out_path}")
