"""Pick one radiologist outline per LIDC-IDRI scan, by a rule fixed before any result was seen.

For every scan: list the (reader, nodule) marks that have an outline of at least 8 points
on some slice, choose one with a seeded random draw, and keep its largest slice.
usage: sample.py <contours.json from parse_lidc.py> <out.json>"""
import json, random, sys, collections

def area(p):
    return abs(sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p))))/2

marks = collections.defaultdict(lambda: collections.defaultdict(list))
for c in json.load(open(sys.argv[1])):
    if len(c['pts']) >= 8 and area(c['pts']) > 0:
        marks[c['series']][(c['reader'], c['nodule'])].append(c)
out = []
for s in sorted(marks):
    key = random.Random('inside-the-line:' + s).choice(sorted(marks[s]))
    out.append(max(marks[s][key], key=lambda c: (area(c['pts']), c['sop'])))
json.dump(out, open(sys.argv[2], 'w'))
print(len(out), 'scans, one outline each')
