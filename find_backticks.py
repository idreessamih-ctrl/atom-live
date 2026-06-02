import json, re

with open("workflows/atom-13-phase-pipeline.json") as f:
    wf = json.load(f)

for node in wf["nodes"]:
    if node.get("name") == "Phase 6 - Prepare Prompt":
        js = node["parameters"]["jsCode"]
        # Find ALL backtick occurrences in the Phase 6 prompt
        # The prompt is in systemPrompt and userPrompt template literals
        in_system = False
        in_user = False
        for i, line in enumerate(js.split("\n")):
            if "systemPrompt:" in line:
                in_system = True
            if "userPrompt:" in line:
                in_user = True
            if in_system or in_user:
                # Count backticks
                bt_count = line.count("`")
                if bt_count > 0:
                    print(f"L{i} [{bt_count} backticks]: {line.strip()[:140]}")
