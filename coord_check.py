import sys

filepath = sys.argv[1]

with open(filepath, 'r', errors='replace') as f:
    lines = f.readlines()

in_entities = False
xs = []
ys = []

for i, line in enumerate(lines):
    s = line.strip()
    if s == 'ENTITIES' and i > 0 and lines[i-1].strip() == '2':
        in_entities = True
        continue
    if s == 'ENDSEC' and i > 0 and lines[i-1].strip() == '0':
        if in_entities:
            break
    if not in_entities:
        continue
    try:
        gc = int(s)
        if gc == 10 and i + 1 < len(lines):
            xs.append(float(lines[i+1].strip()))
        elif gc == 20 and i + 1 < len(lines):
            ys.append(float(lines[i+1].strip()))
    except:
        pass

print(f"X: min={min(xs):.1f} max={max(xs):.1f} count={len(xs)}")
print(f"Y: min={min(ys):.1f} max={max(ys):.1f} count={len(ys)}")

# Check how many coords are near 0 vs far away
near_zero_x = sum(1 for x in xs if abs(x) < 100)
far_x = sum(1 for x in xs if abs(x) > 10000)
print(f"X near zero (<100): {near_zero_x}")
print(f"X far (>10000): {far_x}")

near_zero_y = sum(1 for y in ys if abs(y) < 100)
far_y = sum(1 for y in ys if abs(y) > 10000)
print(f"Y near zero (<100): {near_zero_y}")
print(f"Y far (>10000): {far_y}")
