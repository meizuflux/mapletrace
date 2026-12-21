---
name: MapleTrace
description: A calm, evidence-first workspace for inspecting case material.
colors:
  primary: "#78cbff"
  primary-light: "#9cdcff"
  primary-strong: "#58b2ff"
  primary-deep: "#3d92e3"
  primary-text: "#9cd6ff"
  primary-selected: "#58b2ff1f"
  primary-ink: "#04203a"
  focus: "#8ed5ff"
  workspace: "#10151c"
  panel: "#18202a"
  raised: "#202a36"
  field: "#141b23"
  line: "#2c3946"
  chrome-border: "#33414f"
  question: "#d4ad6a"
  paper: "#e8e4d5"
  paper-canvas: "#eee8de"
  paper-card: "#faf8f1"
  text: "#e6ecf2"
  text-muted: "#a3b2c2"
  contradiction: "#b3262f"
  ink-person: "#7b3f8f"
  ink-device: "#2b5c99"
  ink-event: "#17706a"
  ink-location: "#55721c"
  ink-statement: "#4d5157"
  ink-other: "#6b5d4f"
typography:
  display:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(44px, 5.2vw, 68px)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "42px"
    fontWeight: 400
    lineHeight: 1.1
  excerpt:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  title:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "20px"
    fontWeight: 550
  section:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "16px"
    fontWeight: 550
  case-title:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 550
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  detail:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  compact:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "11px"
    fontWeight: 400
  micro:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "10px"
    fontWeight: 400
  evidence:
    fontFamily: "Excalifont, DM Sans, sans-serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: 1.18
  evidence-summary:
    fontFamily: "Excalifont, DM Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
  evidence-thread:
    fontFamily: "Excalifont, DM Sans, sans-serif"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.25
  label:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "11px"
    fontWeight: 400
rounded:
  pin: "2px"
  subtle: "3px"
  control: "4px"
  button: "5px"
  panel: "6px"
  surface: "7px"
  card: "8px"
spacing:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.panel}"
    padding: "11px 18px"
    height: "44px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "11px 18px"
    height: "44px"
  input-search:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "0 10px"
    height: "36px"
  nav-toolbar:
    backgroundColor: "{colors.workspace}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.panel}"
    width: "48px"
  nav-toolbar-item-active:
    backgroundColor: "{colors.primary-selected}"
    textColor: "{colors.primary-text}"
    rounded: "{rounded.subtle}"
    height: "34px"
  evidence-pin:
    backgroundColor: "{colors.paper-card}"
    padding: "14px 17px 4px"
    width: "248px"
    height: "224px"
---

# Design System: MapleTrace

## Overview

**Creative North Star: “The Evidence Pinboard”**

MapleTrace pairs a cool ink workspace with a faint warm paper canvas and paper evidence cards. Glassy blue, taken from the logo, marks the main action, selection and focus; amber marks open questions. The visual language keeps the board distinctive while making the review path easy to scan during a short demo.

Controls, search, and the primary demo action should remain easy to find. The inspector puts original sources first, and the story and full graph views show the same evidence at two levels of detail. Backend scores are computed ranks shown as labels, never percentages; mock scores are labelled illustrative.

## Brand

The mark is two overlapping chevrons: an off-white chevron (`#f4f2ec`) pointing right, behind a glassy blue chevron pointing left. The upper arm's gradient runs from light sky at the tip (`#a4e0ff`) to `#3b96ee`; the lower arm starts at `#9cdcff`, dips to `#3d92e3` mid-arm and lightens again to `#7acbff`, which gives the glassy fold. `public/mapletrace-mark.svg` is the canonical artwork; `src/components/BrandMark.tsx` renders the same geometry inline (`<BrandMark size={20} />`, where size is the height in px and width follows the 80:56 viewBox; decorative unless `title` is set). Shipped sizes are 20px in the landing and projects nav, 18px in the case navigation and 16px in the landing footer. Favicons are `public/favicon.svg` (the mark on a dark rounded tile, so it reads on light browser chrome), `favicon-32.png`, `favicon.ico` and `apple-touch-icon.png`, rendered from the SVG.

- Place the mark beside the “MapleTrace” wordmark on dark surfaces only; the off-white chevron disappears on paper or white. Never recolor, outline or rotate it.
- Do not use lucide or other stock icons as a stand-in logo.

## Do's and Don'ts

### Do:
- **Do** keep the main demo action visually prominent and controls readable.
- **Do** keep source inspection near the item being reviewed.

### Don't:
- **Don't** use amber question styling as proof that a claim is true.
- **Don't** imply that illustrative scores or placeholder hashes are computed results.
- **Don't** set workspace headings in Newsreader or add a second `h1` to a case page.
- **Don't** put glass fills or backdrop blur on reading surfaces, source excerpts, evidence cards or the paper canvas.

## Assets

- **`design/workspace-concept.webp`:** an exploratory, generated full-screen board concept from an earlier pass. It is not shipped, and its faces, names, claims and text are not evidence or product truth; only its canvas-and-overlay composition informed the layout.
- **Evidence-card font:** licence and provenance in `public/fonts/README.md`.
