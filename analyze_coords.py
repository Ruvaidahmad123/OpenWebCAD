import sys

filepath = sys.argv[1] if len(sys.argv) > 1 else r"backend\OpenWebCAD.Backend\Converted\BLOCK-5_Rev-41_Plan_2_1_1_1.dxf"

with open(filepath, 'r', errors='replace') as f:
    lines = f.readlines()

# Find coordinate ranges in ENTITIES section
in_entities = False
found_entities = 0
xs = []
ys = []
current_entity_type = None
skip_next = False
group_code = None

for i, line in enumerate(lines):
    s = line.strip()
    if s == 'ENTITIES' and i > 0 and lines[i-1].strip() == '2':
        in_entities = True
        continue
    if s == 'ENDSEC' and i > 0 and lines[i-1].strip() == '0':
        if in_entities:
            in_entities = False
        continue
    
    if not in_entities:
        continue
        
    # Track entity types
    if i > 0 and lines[i-1].strip() == '0' and s in ('LINE', 'LWPOLYLINE', 'POLYLINE', 'CIRCLE', 'ARC', 'INSERT', 'TEXT', 'MTEXT', 'HATCH'):
        current_entity_type = s
        found_entities += 1
    
    # Track group codes and values
    # Group code 10 = X coordinate, 20 = Y coordinate
    try:
        gc = int(s)
        if gc == 10 and i + 1 < len(lines):
            val = float(lines[i+1].strip())
            xs.append(val)
        elif gc == 20 and i + 1 < len(lines):
            val = float(lines[i+1].strip())
            ys.append(val)
    except (ValueError, IndexError):
        pass

if xs:
    print(f"Found {found_entities} entities in ENTITIES section")
    print(f"X range: {min(xs):.2f} to {max(xs):.2f}")
    print(f"Y range: {min(ys):.2f} to {max(ys):.2f}")
    print(f"Total X coordinates: {len(xs)}")
    print(f"Total Y coordinates: {len(ys)}")
    
    # Check for bimodal distribution - are coords clustered?
    import statistics
    if len(xs) > 10:
        print(f"\nX mean: {statistics.mean(xs):.2f}, median: {statistics.median(xs):.2f}, stdev: {statistics.stdev(xs):.2f}")
        print(f"Y mean: {statistics.mean(ys):.2f}, median: {statistics.median(ys):.2f}, stdev: {statistics.stdev(ys):.2f}")
        
        # Show first 10 and last 10 x values sorted
        sorted_xs = sorted(xs)
        sorted_ys = sorted(ys)
        print(f"\nSmallest 10 X: {[f'{v:.1f}' for v in sorted_xs[:10]]}")
        print(f"Largest 10 X: {[f'{v:.1f}' for v in sorted_xs[-10:]]}")
        print(f"Smallest 10 Y: {[f'{v:.1f}' for v in sorted_ys[:10]]}")
        print(f"Largest 10 Y: {[f'{v:.1f}' for v in sorted_ys[-10:]]}")
else:
    print("No coordinates found!")
