import sys
from collections import Counter

filepath = sys.argv[1] if len(sys.argv) > 1 else r"backend\OpenWebCAD.Backend\Converted\BLOCK-5_Rev-41_Plan_2_1_1_1.dxf"

with open(filepath, 'r', errors='replace') as f:
    lines = f.readlines()

print(f"Total lines: {len(lines)}")

# Find entity types in ENTITIES section
in_entities = False
entity_types = Counter()
block_names = Counter()
in_blocks = False
current_block = None

for i, line in enumerate(lines):
    s = line.strip()
    if s == 'ENTITIES' and i > 0 and lines[i-1].strip() == '2':
        in_entities = True
        continue
    if s == 'BLOCKS' and i > 0 and lines[i-1].strip() == '2':
        in_blocks = True
        continue
    if s == 'ENDSEC' and i > 0 and lines[i-1].strip() == '0':
        if in_entities:
            in_entities = False
        if in_blocks:
            in_blocks = False
        continue
    
    if in_entities and i > 0 and lines[i-1].strip() == '0':
        entity_types[s] += 1
    
    if in_blocks and i > 0 and lines[i-1].strip() == '0' and s == 'BLOCK':
        # next line pair should be block name (group code 2)
        for j in range(i+1, min(i+20, len(lines))):
            if lines[j].strip() == '2':
                block_names[lines[j+1].strip()] += 1
                break

print("\n--- ENTITIES section entity types ---")
for etype, count in entity_types.most_common():
    print(f"  {etype}: {count}")

print(f"\nTotal entities: {sum(entity_types.values())}")

print("\n--- BLOCKS defined ---")
for bname, count in block_names.most_common(30):
    print(f"  {bname}: {count}")

print(f"\nTotal blocks: {sum(block_names.values())}")

# Check for XREF / external references
xref_count = 0
for i, line in enumerate(lines):
    s = line.strip()
    if 'XREF' in s.upper() or (s == '1' and i+1 < len(lines) and '.dwg' in lines[i+1].lower()):
        xref_count += 1

print(f"\nXREF references found: {xref_count}")
