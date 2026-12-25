# CivicLens Hackathon Demo Script (`< 3` Minutes)

**Total Runtime:** **`2:55`** *(strictly under 3:00)*  
**Core Storyline:** Show how multiple Delhi NCR resident complaints converge into **one verified, auditable civic issue** with AI-assisted Hinglish intake, transparent provenance, and reversible moderation.

---

## Pre-Demo Setup Checklist

- [ ] Reset seed data cleanly before recording/presenting:
  ```bash
  npm run seed:reset
  ```
- [ ] Start locally (`npm run dev` on `http://localhost:3000` with `ALLOW_DEMO_FALLBACK=true` in `.env.local`) **or** open the live Amplify Hosting URL (with Aurora pre-warmed at `AURORA_MIN_ACU=0.5` and `GET /api/health` returning `200`).
- [ ] Open browser at `1440×900` (zoom `100%`) with clean session state (signed out on `/`).
- [ ] **Backup note:** If running live on AWS and experiencing slow venue Wi-Fi, keep the local zero-AWS instance running on `http://localhost:3000` as an instant deterministic fallback.

---

## Timestamped Walkthrough (`0:00–2:55`)

### `0:00–0:30` — Landing `/` & Rajiv Chowk Convergence (`3→1`)
- **Action:** Start on `/`. Toggle **EN ↔ HI** in the header briefly, return to EN, highlight the live duplicate noise-reduction KPI (**`61%` noise reduction** — `54` reports consolidated into `21` active canonical issues across `6` Delhi NCR hubs), and click the Rajiv Chowk showcase issue **`dl-rd-001`** (`Deep road pothole near Rajiv Chowk Metro Gate 4`).
- **Talking point:** *"Across Delhi NCR, 54 resident submissions collapse into 21 active canonical issues — a 61% noise reduction. At Rajiv Chowk Metro Gate 4, three separate reports converge into one NDMC-routed record (`dl-rd-001`) instead of getting lost in silos."*

### `0:30–1:00` — `/map` Civic Intelligence Map & Analyst Drawer
- **Action:** Navigate to **`/map`**. Show MapLibre (`6.23.1`) Delhi NCR cluster pins and the jurisdiction routing hint badge (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`). Open the **Analyst Drawer**, toggle the density heatmap, point out SLA aging and duplicate consolidation KPIs, and click a hotspot to fly the map camera smoothly.
- **Talking point:** *"CivicLens serves public transparency and civic analysts in one surface — live spatial clustering, jurisdiction routing hints, SLA aging, and click-to-fly-to hotspots with zero mandatory map billing keys."*

### `1:00–1:45` — Resident Sign-In & `/report` Hinglish AI Capture
- **Action:** Open `/sign-in` → select **`Aarav Mehta` (`resident` persona)** → open **`/report`**.
  1. Enter a Hinglish report near an existing active issue (e.g., pothole / drainage / streetlight near Connaught Place / Rajiv Chowk) and optionally attach a sample photo or short voice note.
  2. Trigger AI extraction to show structured category, severity, jurisdiction hint, and English normalization alongside preserved Hinglish text.
  3. Advance to the duplicate check step showing the **medium-confidence (`0.60–0.87`)** match prompt.
  4. Click **`"+1 Confirm & Attach My Evidence"`** to join the canonical issue rather than creating a duplicate.
- **Talking point:** *"Residents can speak or type in English, Hindi, or Hinglish. Bedrock extracts structured fields while preserving original phrasing, and our hybrid spatial + multilingual embedding scorer catches likely duplicates before submission — turning noise into corroborating evidence."*

### `1:45–2:15` — `/issues/[id]` Timeline, Provenance & Reopen Accountability
- **Action:** View the linked canonical issue on **`/issues/[id]`** (or `/issues/dl-rd-001`):
  1. Toggle **Original HI ↔ EN** on a bilingual evidence entry.
  2. Click **`"Why?"`** to inspect the AI provenance popover (model, prompt version, confidence factors).
  3. Click **`"+1 Confirm / Follow"`** to demonstrate idempotent corroboration.
  4. Jump to **`/issues/hr-rd-006`** (*Recurrent cratered patch resurfacing failed on DLF Phase 3 U-turn*, `reopened`) to show a full `reported → in_progress → resolved → reopened` accountability history — noting that any currently `resolved` issue (such as `dl-ln-004`, `dl-sl-004`, or `up-no-004`) exposes **`"Not Actually Fixed — Reopen"`** live.
- **Talking point:** *"Every decision stays inspectable: original Hindi text beside English normalization, AI provenance behind 'Why?', privacy-masked 'Verified Resident' attribution, and reopen accountability so premature closures never bury an unfixed road."*

### `2:15–2:55` — Moderator Sign-In, Merge/Unmerge & Closing-Photo Check
- **Action:** Switch via `/sign-in` → **`Priya Sharma` (`moderator` persona)** → open **`/moderator`**.
  1. Show the role-gated triage queue (`needs_review`, `reopened`, `high_severity`).
  2. Point out **`dl-cp-004-merged`** (already merged into `dl-cp-002` in the Connaught Place cluster) and demonstrate **Unmerge → Merge** reversibility via the transactional dialog backed by `issue_merges` snapshots.
  3. Trigger the **advisory closing-photo verification** check on a candidate resolution and note that moderators remain in control — AI flags risk without auto-closing issues.
- **Talking point:** *"Moderators get a clean triage queue with fully reversible Merge, Unmerge, and Split backed by database snapshots, plus advisory closing-photo verification — human accountability supported by transparent AWS AI."*

---

## Timing Check

| Segment | Window | Duration |
|---|---|---|
| Landing `/` & `dl-rd-001` (`3→1`) | `0:00–0:30` | `0:30` |
| `/map` + Analyst Drawer | `0:30–1:00` | `0:30` |
| `/report` Hinglish AI + duplicate confirm | `1:00–1:45` | `0:45` |
| `/issues/[id]` HI↔EN + `"Why?"` + `hr-rd-006` | `1:45–2:15` | `0:30` |
| `/moderator` `dl-cp-004-merged` + closing-photo check | `2:15–2:55` | `0:40` |
| **Total** | **`0:00–2:55`** | **`2:55` (`< 3:00`)** |
