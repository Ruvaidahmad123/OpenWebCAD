"""Compact analysis of DXF colors."""
import sys

filepath = sys.argv[1]

with open(filepath, 'r', errors='replace') as f:
    lines = f.readlines()

# Parse layer colors from TABLES
in_tables = False
in_layer_table = False
layer_name = None
layer_colors = {}

for i, line in enumerate(lines):
    s = line.strip()
    prev = lines[i-1].strip() if i > 0 else ''
    if s == 'TABLES' and prev == '2':
        in_tables = True
    elif in_tables and s == 'ENDSEC' and prev == '0':
        break
    elif in_tables and prev == '2' and s != 'LAYER' and s != 'TABLE':
        layer_name = s
    elif in_tables and prev == '62':
        try:
            if layer_name:
                layer_colors[layer_name] = int(s)
        except:
            pass

# Parse entity colors
in_entities = False
color_none = 0
color_256 = 0
color_other = {}
total = 0

for i, line in enumerate(lines):
    s = line.strip()
    prev = lines[i-1].strip() if i > 0 else ''
    if s == 'ENTITIES' and prev == '2':
        in_entities = True
        continue
    if in_entities and s == 'ENDSEC' and prev == '0':
        break
    if in_entities and prev == '62':
        try:
            c = int(s)
            color_other[c] = color_other.get(c, 0) + 1
        except:
            pass

print(f"Layers: {len(layer_colors)}")
for name in sorted(layer_colors.keys())[:25]:
    print(f"  {name}: color={layer_colors[name]}")

print(f"\nEntity color codes (group 62):")
for c, cnt in sorted(color_other.items(), key=lambda x: -x[1])[:15]:
    print(f"  color {c}: {cnt} entities")
print(f"Total entities with group 62: {sum(color_other.values())}")
