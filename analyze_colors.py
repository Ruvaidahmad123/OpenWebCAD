"""Analyze color codes in the DXF entities and layers."""
import sys

filepath = sys.argv[1]

with open(filepath, 'r', errors='replace') as f:
    lines = f.readlines()

# Parse TABLES section to find LAYER table colors
print("=== LAYER TABLE ===")
in_tables = False
in_layer_table = False
current_layer_name = None
layer_colors = {}

for i, line in enumerate(lines):
    s = line.strip()
    if s == 'TABLES' and i > 0 and lines[i-1].strip() == '2':
        in_tables = True
        continue
    if in_tables and s == 'ENDSEC' and i > 0 and lines[i-1].strip() == '0':
        in_tables = False
        break

    if in_tables:
        # Looking for LAYER entries
        if s == 'LAYER' and i > 0 and lines[i-1].strip() == '0':
            in_layer_table = True
            current_layer_name = None
            continue
        if s == 'ENDTAB' and i > 0 and lines[i-1].strip() == '0':
            in_layer_table = False
            continue

        if in_layer_table:
            prev = lines[i-1].strip() if i > 0 else ''
            if prev == '2':  # Layer name
                current_layer_name = s
            elif prev == '62':  # Color number
                try:
                    color_val = int(s)
                    if current_layer_name:
                        layer_colors[current_layer_name] = color_val
                except:
                    pass

for name, color in sorted(layer_colors.items(), key=lambda x: x[0]):
    print(f"  Layer '{name}': color={color}")
print(f"Total layers with colors: {len(layer_colors)}")

# Parse ENTITIES section to see color codes  
print("\n=== ENTITY COLORS ===")
in_entities = False
entity_color_counts = {}
entity_layer_counts = {}
current_entity_type = None
current_color = None
current_layer = None
entity_count = 0

for i, line in enumerate(lines):
    s = line.strip()
    if s == 'ENTITIES' and i > 0 and lines[i-1].strip() == '2':
        in_entities = True
        continue
    if in_entities and s == 'ENDSEC' and i > 0 and lines[i-1].strip() == '0':
        break

    if not in_entities:
        continue

    prev = lines[i-1].strip() if i > 0 else ''

    # New entity
    if prev == '0' and s in ('LINE', 'LWPOLYLINE', 'POLYLINE', 'CIRCLE', 'ARC', 'TEXT', 'MTEXT', 'INSERT', 'HATCH', 'SPLINE', 'ELLIPSE', 'DIMENSION', 'LEADER', 'SOLID', 'POINT'):
        # Save previous
        if current_entity_type:
            key = f"color={current_color}"
            entity_color_counts[key] = entity_color_counts.get(key, 0) + 1
            if current_layer:
                entity_layer_counts[current_layer] = entity_layer_counts.get(current_layer, 0) + 1
        current_entity_type = s
        current_color = None  # Will be set if group 62 is found
        current_layer = None
        entity_count += 1

    # Group code 62 = Entity color
    if prev == '62':
        try:
            current_color = int(s)
        except:
            pass

    # Group code 8 = Layer name
    if prev == '8':
        current_layer = s

# Save last entity
if current_entity_type:
    key = f"color={current_color}"
    entity_color_counts[key] = entity_color_counts.get(key, 0) + 1

print(f"Total entities parsed: {entity_count}")
print("\nEntity color distribution:")
for key, count in sorted(entity_color_counts.items(), key=lambda x: -x[1]):
    print(f"  {key}: {count}")

print(f"\nEntity layer distribution (top 20):")
for layer, count in sorted(entity_layer_counts.items(), key=lambda x: -x[1])[:20]:
    color = layer_colors.get(layer, '?')
    print(f"  Layer '{layer}' (color={color}): {count} entities")
