# Inside the Line

The contour tool in the public [altis-labs fork of cornerstoneTools](https://github.com/altis-labs/cornerstoneTools) reads HU statistics from the wrong pixels. Upstream corrected the function in January 2020, six weeks after the fork branched off, and the correction never came across.

**Live page: https://roboht.github.io/inside-the-line/** Pick a real CT slice, move the radiologist's outline or draw your own, and compare the fork as it is today with the same fork plus the fix.

![The page with one outline, the pixels the fork gets wrong, and the numbers side by side](docs/uat/desktop-outline.png)

## What I measured

One radiologist outline from each LIDC-IDRI scan that has one, 878 in all. A script drew each with the mouse in the fork's own FreehandRoi tool, in a browser, and the fork and the fixed fork each read the result.

| | Outlines |
|---|---|
| Mean HU off by more than 20 | 472 of 878 |
| Mean HU off by more than 50 | 267 of 878 |
| Mean HU off by more than 100 | 133 of 878 |
| Median error, left half of the image | 41 HU |
| Median error, right half of the image | 12 HU |
| Different minimum HU | 615 of 878 |

A second run with other zoom levels and pan positions gave 270 of 877 over 50 HU.

## The fix

* [`fix/contour-hu-stats`](https://github.com/altis-labs/cornerstoneTools/compare/master...RobOHt:cornerstoneTools:fix/contour-hu-stats) is upstream's commit with its author kept, plus ten tests. Eight of them fail on master and all pass with the fix.
* [`fix/contour-hu-stats-pixel-centres`](https://github.com/RobOHt/cornerstoneTools/tree/fix/contour-hu-stats-pixel-centres) also reads whole pixels at their centres. Upstream does not do this either. Without it, 123 of 878 outlines are more than 50 HU from the mean of the pixels whose centre is inside.

The repository's own 312 tests pass on master, and they pass on both branches together with the new ones, 322 and 323. The fork no longer ships jest, so I ran them with jest 29 and `canvas` installed beside it.

## What this does not say

I can see the public fork and not Nota, so I do not know whether anybody sees these numbers. It has nothing to do with IPRO. Lengths, areas, the ellipse tool and the segmentation scissors do not use this function. The page is not connected with Altis Labs and is not for clinical use.

## Run it again

```bash
python3 -m http.server 8099 -d docs          # the page, at http://localhost:8099
node study/uat.cjs http://localhost:8099/    # every flow, desktop and phone, in WebKit
python3 study/check_numbers.py               # every number in this file and on the page against the data
```

The measurement needs about 500 MB of CT slices. `study/data/sample.json` lists them.

```bash
python3 study/fetch.py study/data/sample.json dcm
uv run --with pydicom --with numpy python study/to_raw.py study/data/sample.json dcm site/raw
cp study/draw.html docs/lib/*.js site/
node study/measure.cjs site results.json     # about 50 seconds with six browsers
uv run --with numpy python study/analyse.py results.json site/raw
```

`measure.cjs` and `uat.cjs` use [playwright-core](https://www.npmjs.com/package/playwright-core) with WebKit. `study/sample.py` holds the sampling rule, committed before the first measurement.

`docs/lib/tools-A.js` is altis-labs master at `756e8f8e`, `tools-B.js` the first branch and `tools-C.js` the second, each built with the repository's own webpack config.

## Sources

CT slices and outlines from [LIDC-IDRI](https://doi.org/10.7937/K9/TCIA.2015.LO9QL9SX), Armato SG et al., The Cancer Imaging Archive, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), converted from DICOM to plain HU values. cornerstoneTools, cornerstone-core, cornerstone-math and Hammer.js are MIT licensed. The rest of this repository is MIT licensed too.
