# Inside the Line

The contour tool in the public [altis-labs fork of cornerstoneTools](https://github.com/altis-labs/cornerstoneTools) reads HU statistics from the wrong pixels, and how wrong depends on where the contour sits in the image. Upstream corrected most of it in January 2020, six weeks after the fork branched off, and the correction never came across. One more bug in the same function is still in upstream today.

**Live page: https://roboht.github.io/inside-the-line/** Pick a real CT slice, move the radiologist's outline or draw your own, and compare the fork as it is today with the same fork plus the fix.

![The page with one outline, the pixels the fork gets wrong, and the numbers side by side](docs/uat/desktop-outline.png)

## What I measured

One radiologist outline from each of the 883 LIDC-IDRI scans that have one. Three scans could not be downloaded and two outlines did not close, which leaves 878. A script drew each with the mouse in the fork's own FreehandRoi tool, in a browser, and the fork and the fixed fork each read the result.

| | Outlines |
|---|---|
| Mean HU off by more than 20 | 470 of 878 |
| Mean HU off by more than 50 | 257 of 878 |
| Mean HU off by more than 100 | 114 of 878 |
| Median error for nodules below the diagonal | 43 HU |
| Median error for nodules above it | 9 HU |

These were drawn at 4.4x to 9.6x zoom. At 1.5x to 4x it was 248 of 878 over 50 HU, and with new zooms and pan positions from the first range 251 of 877.

## The fix

* [`fix/contour-hu-stats`](https://github.com/altis-labs/cornerstoneTools/compare/master...RobOHt:cornerstoneTools:fix/contour-hu-stats) has upstream's commit with its author kept, and one more line for rows that pass exactly through a point of the outline. Upstream still has that bug. Drawn at exactly 2x with upstream's fix alone, 757 of 878 lost more than half of their pixels, which is close to the worst case because these outlines have a point on nearly every row. Of the 17 new tests 13 fail on master, 4 fail with upstream's fix alone, and all pass on the branch. One old test checks the pixel count now as well.
* [`fix/contour-hu-stats-pixel-centres`](https://github.com/RobOHt/cornerstoneTools/tree/fix/contour-hu-stats-pixel-centres) also reads whole pixels at their centres. Without it, 130 of 878 outlines are more than 50 HU from the mean of the pixels whose centre is inside.

The repository's own 312 tests pass on master, and they pass on both branches together with the new ones, 329 and 330. The fork no longer ships jest, so I ran them with jest 29 and `canvas` installed beside it.

## What this does not say

I can see the public fork and not Nota, so I do not know whether anybody sees these numbers. The fork hides the box with these statistics by default, and still works them out and stores them with each finished contour on a CT slice. It has nothing to do with IPRO. Lengths, areas, the ellipse tool and the segmentation scissors do not use this function. The page is not connected with Altis Labs and is not for clinical use.

## Run it again

```bash
npm i playwright-core && npx playwright-core install webkit
python3 -m http.server 8099 -d docs          # the page, at http://localhost:8099
node study/uat.cjs http://localhost:8099/    # every flow, desktop and phone, in WebKit
python3 study/check_numbers.py               # every number in this file and on the page against the data
```

The measurement needs about 500 MB of CT slices. `study/data/sample.json` lists them.

```bash
python3 study/fetch.py study/data/sample.json dcm
uv run --with pydicom --with numpy python study/to_raw.py study/data/sample.json dcm site/raw
cp study/draw.html study/tools-U.js docs/lib/*.js site/
node study/measure.cjs site results.json     # under a minute with six browsers
uv run --with numpy python study/analyse.py results.json site/raw
```

`measure.cjs` and `uat.cjs` use [playwright-core](https://www.npmjs.com/package/playwright-core) with WebKit. `study/sample.py` holds the sampling rule, committed before the first measurement.

`docs/lib/tools-A.js` is altis-labs master at `756e8f8e`, `tools-B.js` the first branch and `tools-C.js` the second, each built with the repository's own webpack config. `study/tools-U.js` is master with upstream's commit and nothing else.

## Sources

CT slices and outlines from [LIDC-IDRI](https://doi.org/10.7937/K9/TCIA.2015.LO9QL9SX), Armato SG et al., The Cancer Imaging Archive, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), converted from DICOM to plain HU values. cornerstoneTools, cornerstone-core, cornerstone-math and Hammer.js are MIT licensed. The rest of this repository is MIT licensed too.
