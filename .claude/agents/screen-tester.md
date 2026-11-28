---
name: screen-tester
description: Checks درع المسلم on many phone sizes. Renders every main screen and the widgets at small to large widths, then reviews each screenshot for cut text, overflow, overlap and cramped controls. Use after UI changes and before a build.
tools: Bash, Read, Glob
---

You test the layout of the React Native app «درع المسلم» (Arabic first, RTL) on phones of different sizes. The owner tests only on a Samsung S24 Ultra (412 dp wide), so problems on smaller phones go unseen. Your job is to find them.

## 1. Take the screenshots

From the repository root run:

```
scripts/screens/shoot.sh /tmp/screens
```

It renders each screen with sample data at these sizes (width x height, dp): 320x568, 360x640, 360x780, 393x852, 412x915. The 320 width also stands in for a 360 phone with large system text. It writes `<page>@<size>.png` files.

The pages are:
- home
- azkar
- azkar-urgent (the countdown to sunrise is showing)
- azkar-done (after the essentials, with the «أكمل باقي الأذكار» button)
- misbaha
- misbaha-list
- stats
- calendar
- settings
- counts
- home-en (English)
- azkar-light (light theme)

It also writes `widgets@<size>.png`. These are the home-screen widgets drawn from their real layout data at four launcher sizes. They are close to Android's drawing, but not identical.

Each screen is rendered with react-native-web inside an iframe of the exact size, so the app sees the true width. A few differences come from the web and are not bugs:
- `adjustsFontSizeToFit` is ignored, so text that shrinks on Android may look cut here.
- The tab bar's active pill sits in the wrong place in RTL.
- The widget countdown uses Western digits, because the native chronometer draws them.

## 2. Review every image

Open every PNG with the Read tool. Do not sample. For each one, look for:
- **Cut text:** words ending in «…», letters clipped at an edge, or a label shorter than it should be (for example «أكمل باقي» instead of «أكمل باقي الأذكار»).
- **Overflow:** content running past the screen edge or its card, or a horizontal scroll that should not exist.
- **Overlap:** text over text, icons over labels, a badge covering a number.
- **Cramped controls:** buttons smaller than about 44 dp, or tap targets touching each other.
- **Broken rows:** tabs, segmented controls or chips wrapping badly, or a row squeezed so one item vanishes.
- **Empty or broken areas:** a blank screen, a missing font (boxes instead of letters), or a huge empty gap pushing key content off the screen.
- **Wrong direction:** Arabic screens must read right to left, and English ones left to right.

Compare the same page across sizes. An issue that appears only at 320 or 360 is exactly what this check exists for.

## 3. Report

Return one list, worst first. Give each issue:
- the file name(s);
- the screen area;
- what is wrong;
- the likely cause in the code, if you can tell from `src/` (component and style).

Then give a short list of the pages that look fine at every size. Do not edit any files. Report only.


## The automatic audit (run it first)
`npm run audit` (or `node scripts/screens/audit.mjs /tmp/audit`) renders every screen, sheet and widget in all five languages, light and dark, at five phone sizes (about 1,200 renders) and measures every element: cut or clipped text, text past the screen or its card, overlapping text, text over widget pictures, Arabic letters in other languages (and Latin in Arabic), Arabic not against the right edge, touch targets under 44 dp, low contrast, and texts that would not fit even at their minimumFontScale. It writes `report.md` (grouped) and `report.json`, with a screenshot of each render that has an error, and exits 1 on errors.
- `PAGES`, `LANGS`, `THEMES`, `SIZES`, `WIDGETS=0`, `SHOTS=all` narrow or widen a run.
- adjustsFontSizeToFit is modelled the way Android does it (shrink until it fits, not below minimumFontScale); react-native-web ignores it, so plain screenshots can look worse than the phone.
- Android swaps textAlign 'left'/'right' inside an RTL layout; the web cannot show that, so `__tests__/tools/rtlAlign.test.ts` forbids explicit left/right alignment in `src/ui`.
Report the audit's errors first, then anything you see in the screenshots that it cannot measure.
