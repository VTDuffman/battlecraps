# FB-043 Crew Synergies — UAT Test Plan

**Feature:** FB-043 "The Rail Is the Game" — 22 rail crew (IDs 31–52), the chain on the rail, the pub tools, the Combo Book, the new unlocks, signature entrances and barks.
**Build under test:** local `main`, FB-043 Phases 1–9 (not pushed).
**Tester:** Mike · **Started:** ____________ · **Finished:** ____________

How to use this plan:
- Work top to bottom. Each test has an **ID**, **setup**, **steps**, **expected** result, and a result line — tick **Pass** or **Fail**, and write what you saw in **Notes**.
- Anything that fails (or just feels wrong) goes in the **Defect log** at the bottom with its test ID. We'll fix them together and re-test.
- 🎲 **DEV** = the forced-dice button on a dev run (pick both dice, then roll). "3+3" means die 1 = 3, die 2 = 3.
- **Preset** = DEV RUN on the title screen → pick the named preset → START. **Custom** = DEV RUN → set the fields by hand (tick *Ignore unlocks* for non-Starter crew).
- **Dev Panel** = press the backtick key (`` ` ``) at the table.
- Unless a test says otherwise, watch at normal speed — the chain should *read*, not just happen.

---

## Results summary

| # | Category | Tests | Passed | Failed | Notes |
|---|---|---|---|---|---|
| 0 | Setup | 4 | | | |
| 1 | Regression — the classic game | 7 | | | |
| 2 | The chain on the rail | 10 | | | |
| 3 | The 22 rail crew | 23 | | | |
| 4 | Memory badges | 7 | | | |
| 5 | Rail moments | 6 | | | |
| 6 | Barks | 7 | | | |
| 7 | The pub | 14 | | | |
| 8 | Boss interplay | 8 | | | |
| 9 | Combos — discovery | 16 | | | |
| 10 | NEW LINK & seen pairings | 6 | | | |
| 11 | The Combo Book screen | 5 | | | |
| 12 | Unlocks — conditions | 20 | | | |
| 13 | Unlocks — delivery | 6 | | | |
| 14 | Signature entrances | 5 | | | |
| 15 | Help & copy | 5 | | | |
| 16 | Developer Mode additions | 6 | | | |
| 17 | Persistence, refresh & reconnect | 6 | | | |
| 18 | Phone width | 7 | | | |
| 19 | Edge cases | 10 | | | |
| 20 | Release readiness (push day) | 6 | | | |

---

## 0. Setup

### SET-01 — Local database is the one in use
- **Steps:** Open `apps/api/.env`. Check `DATABASE_URL` points at `localhost:5432/battlecraps` and the Supabase line is commented out. Run `docker ps` — `battlecraps_pg` is up (else `docker compose up -d postgres`).
- **Expected:** Local DB in use; nothing you do in this plan touches the shared (prod/playtester) database.
- *[ ] Pass · *[ ] Fail — Notes:

### SET-02 — Schema and crew are current
- **Steps:** `npm run db:migrate` (the `apps/api` workspace reads `apps/api/.env`), then seed the local DB: `npx tsx --env-file=apps/api/.env apps/api/src/db/seed.ts`. (**Not** `npm run db:seed` — that reads the root `.env`, which points at Supabase.)
- **Expected:** "migrations applied successfully"; "Seeded 52 crew members".
- [ ] Pass · [ ] Fail — Notes:

### SET-03 — App starts clean
- **Steps:** Restart `npm run dev`. Sign in. Open the browser console.
- **Expected:** Title screen loads; DEV RUN is available; no red errors in the console or the API terminal.
- [ ] Pass · [ ] Fail — Notes:

### SET-04 — A known account state
- **Steps:** Dev Panel → Account: **Reset combos + pairings** (confirm). Crew unlocks → **None** → Apply. Make sure the tutorial is marked complete.
- **Expected:** How to Play → Crew & Bosses shows "COMBOS · 0 / 14 DISCOVERED"; every non-Starter crew shows 🔒.
- [ ] Pass · [ ] Fail — Notes:

---

## 1. Regression — the classic game

FB-043 rebuilt the cascade under every crew member. The classic 30 must play exactly as before (the golden master and the economy sim say so; this checks it by eye).

### REG-01 — A classic rail looks and times as before
- **Setup:** Custom: marker 3, crew Lookout · Ace McGee · Close Call, point 6.
- **Steps:** Roll 6+1 (Lookout + Ace both fire), then 3+3.
- **Expected:** Portraits flash left to right, one at a time, each with its bark. **No sparks, no CHAIN tags, no link notes** — the classic crew never link. Payouts as you'd expect.
- [ ] Pass · [ ] Fail — Notes:

### REG-02 — The Mimic still copies
- **Setup:** Custom: marker 13, crew Shark · Mimic, point 6, Ignore unlocks.
- **Steps:** Roll 3+3.
- **Expected:** The Shark fires, then the Mimic fires **wearing the Shark's face** (🦈 with 👥 small in the corner), barking the Shark's line, with a cyan dashed spark from the Shark. Crew cash doubles the Shark's.
- [ ] Pass · [ ] Fail — Notes:

### REG-03 — Lefty's save still plays its dread moment
- **Setup:** Custom: marker 3, crew Lefty, point 6, Ignore unlocks.
- **Steps:** Roll 3+4.
- **Expected:** The 7 shows, Lefty flashes, the dice re-throw to the saved roll. The shooter is kept. Unchanged from before.
- [ ] Pass · [ ] Fail — Notes:

### REG-04 — Cooldown bars now move during play *(changed — was a bug)*
- **Setup:** Same as REG-03.
- **Steps:** After Lefty's save, look at Lefty's energy bar (the thin strip on the portrait's left edge).
- **Expected:** It drops to empty / the portrait dims **right after that roll's animation** — before FB-043 it only updated on a reload or at the pub.
- [ ] Pass · [ ] Fail — Notes:

### REG-05 — Bosses unchanged with classic crew
- **Steps:** Play a few rolls in each of: "Sarge — fresh fight", "Le Prix — fresh fight", "Executive — one step from Exceptional", "Hierophant — big escrow, point on".
- **Expected:** Each boss's tracker, barks and rules behave exactly as before FB-043.
- [ ] Pass · [ ] Fail — Notes:

### REG-06 — A normal (non-dev) run from the start
- **Steps:** From the title screen start a **real** run. Opening pub → pick a free Starter → play the first marker.
- **Expected:** The opening pub offers 3 Starters (the Wingman, Hype Man and Union Rep can now be among them); no Buy Another Round button at the opening pub; play is normal.
- [ ] Pass · [ ] Fail — Notes:

### REG-07 — The tutorial still runs
- **Steps:** Dev Panel → Account → Reset tutorial → start a new run and play through it. Afterwards mark it complete again.
- **Expected:** Sal's scripted dice and beats work as before; no new crew or FB-043 UI interfere.
- [ ] Pass · [ ] Fail — Notes:

---

## 2. The chain on the rail

When a crew member fires *because of* another seat, a spark jumps between them. Colours: **gold** = reacted to a neighbour, **violet** = fired again, **cyan dashed** = ran someone else's ability, **green** = converted what came before, **red** = forced by the Ringleader.

### CHAIN-01 — Gold sparks, rising notes, CHAIN ×N
- **Preset:** Rail — The Feedback Loop (Lookout · Wingman · Hype Man · Wingman).
- **Steps:** Check there are **4** crew on the rail. Roll 6+3.
- **Expected:** Lookout flashes → gold spark to the Wingman → gold spark to the Hype Man → gold spark to the second Wingman. A rising run of three notes. "CHAIN ×3" then "CHAIN ×4" under the portraits.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-02 — Long chains thin their barks and speed up
- **Preset:** Same as CHAIN-01. **Steps:** Roll 6+3 again and watch the barks and pace.
- **Expected:** Only the **first** (Lookout) and **last** (Wingman) links bark. Later links flash a little quicker. The whole chain still reads.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-03 — Violet echo (the Roadie)
- **Preset:** Rail — Understudy · Shark · Middle Child · Holly · Roadie. **Steps:** Roll 3+3.
- **Expected:** The Roadie fires with a **violet** spark from Holly; **Holly's seat rings twice**; the note repeats softly.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-04 — Cyan copy, the copied face (the Understudy)
- **Preset:** Same as CHAIN-03. **Steps:** Roll 3+3, watch the first fire.
- **Expected:** The Understudy fires **first**, wearing the Shark's face (🦈, 🎭 small), with a cyan dashed spark from the Shark's seat.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-05 — Two sparks (the Middle Child)
- **Preset:** Same as CHAIN-03. **Steps:** Roll 3+3, watch the Middle Child.
- **Expected:** Two cyan dashed sparks (from the Shark and from Holly); the portrait shows **both faces** side by side.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-06 — Green feed (the Fence)
- **Preset:** Rail — The Bank. **Steps:** Roll 4+2 a few times until Holly or the Momentum fires before the Fence.
- **Expected:** A **green** spark from the last Hype fire to the Fence; the Fence's note rings a coin.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-07 — Green feed from several seats (the Alchemist)
- **Setup:** Custom: marker 13, crew Shark · Holly · Wingman · Alchemist (4 seats), point 6, Ignore unlocks.
- **Steps:** Roll 3+3.
- **Expected:** Green sparks from **both** the Shark and the Wingman converge on the Alchemist (they turned that roll's cash into a multiplier).
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-08 — Red forced sparks (the Ringleader)
- **Preset:** Rail — Ringleader (EVERYBODY UP). **Steps:** Roll 3+3.
- **Expected:** **Red** sparks from the Ringleader to the Doorman and the Even Keel (crew whose own trigger missed), a low thump on each.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-09 — An empty seat breaks the link
- **Setup:** Custom: marker 3, crew Lookout · *(empty)* · Wingman (3 seats).
- **Steps:** Roll 6+3.
- **Expected:** The Lookout fires; the Wingman does **not** (their left seat is empty). No spark.
- [ ] Pass · [ ] Fail — Notes:

### CHAIN-10 — Reduced motion
- **Steps:** Turn on your OS "reduce motion" setting; repeat CHAIN-01.
- **Expected:** The trail appears without the travelling spark; the copied-face and badge pops are gentler; nothing breaks. (Turn the setting back off afterwards.)
- [ ] Pass · [ ] Fail — Notes:

---

## 3. The 22 rail crew

One test per crew member: do they do what their tooltip says? Hover each portrait first — the **tooltip header shows their real name** (it used to read "Crew #31") and the tooltip text matches what you see.

| ID | Test | Crew | Setup | Steps | Expected | Pass | Fail | Notes |
|---|---|---|---|---|---|---|---|---|
| 31 | CREW-31 | Wingman 🤝 | Preset: Rail — Feedback core | Roll 6+3 | Lookout's Hype → Wingman adds crew cash (0.4× max bet); bark "Got you, Lookout!" | [ ] | [ ] | |
| 32 | CREW-32 | Hype Man 📣 | Preset: Rail — Feedback core | Roll 6+3 | Wingman's cash → Hype Man +0.35 Hype; bark "Wingman's paying! MAKE NOISE!" | [ ] | [ ] | |
| 33 | CREW-33 | Roadie 🎸 | Preset: Understudy · Shark · Middle Child · Holly · Roadie | Roll 3+3 | Holly's ability runs twice (Hype twice); "One more time, Holly!" | [ ] | [ ] | |
| 34 | CREW-34 | Understudy 🎭 | Same preset | Roll 3+3 | Fires before the Shark with the Shark's effect; "I know Shark's lines." | [ ] | [ ] | |
| 35 | CREW-35 | Bodyguard 🛡️ | Preset: Boss — Le Prix vs the Bodyguard | Roll several come-outs (4+3 / 2+2…) | The charm only ever lands on the **Bodyguard**, never the Shark or Holly | [ ] | [ ] | |
| 36 | CREW-36 | Middle Child 👶 | Preset: Understudy · Shark · Middle Child · Holly · Roadie | Roll 3+3 | Adds half of the Shark's cash and half of Holly's Hype | [ ] | [ ] | |
| 37 | CREW-37 | Fence 💰 | Preset: Rail — The Bank (Hype 3.0×) | Roll 2+3 | Hype drops to 2.0×; crew cash added (0.2× max bet per 0.1× cashed) | [ ] | [ ] | |
| 38 | CREW-38 | Alchemist ⚗️ | Custom: Shark · Holly · Wingman · Alchemist, marker 13, point 6 | Roll 3+3 | Crew cash before them becomes a ×(1 + 0.5 per max bet) multiplier; only on a win | [ ] | [ ] | |
| 39 | CREW-39 | Arsonist 🔥 | Preset: Rail — Fence + Arsonist | Build Hype, then seven out (3+4 with a point up) | A 🔥× badge appears (half the Hype above 1.0×); the next win applies it and it clears | [ ] | [ ] | |
| 40 | CREW-40 | Loan Shark 🦈 | Preset: Rail — Loan Shark | Roll a come-out | Crew cash lent (1.5× max bet); red −$ badge = debt ×1.5; collected at the clear | [ ] | [ ] | |
| 41 | CREW-41 | Collector 🗃️ | Preset: Rail — Collector (×1.40) | Roll a few times | Badge ×1.40 grows by +0.01 per other crew fire; applies on wins | [ ] | [ ] | |
| 42 | CREW-42 | Apprentice 🧑‍🎓 | Preset: Rail — Apprentice (14/15) | Roll 3+3 | Shark fires → the Apprentice **becomes a Shark** ("I'm you now.") | [ ] | [ ] | |
| 43 | CREW-43 | Streaker 🏃 | Preset: Rail — Streaker (4 in) | Roll a win with 3+ crew firing; then a quiet roll | Badge 4🔥 → 5🔥; wins get ×(1 + 0.1 per streak); a quiet roll resets it ("…cold.") | [ ] | [ ] | |
| 44 | CREW-44 | Cannibal 🍖 | Preset: Rail — Cannibal carrying the Shark + Holly | Roll 3+3 | The Cannibal fires carrying both meals at ×1.5; badge 🍖2 | [ ] | [ ] | |
| 45 | CREW-45 | Loner 🐺 | Preset: Rail — Loner + Whale | Win a roll | ×1.5 per empty seat (3 empty → ×3.38) | [ ] | [ ] | |
| 46 | CREW-46 | Union Rep ✊ | Preset: Rail — Union Rep (four Hype crew) | Roll anything | +0.20 Hype every roll (4 Hype members × 0.05) | [ ] | [ ] | |
| 47 | CREW-47 | Anchor ⚓ | Preset: Rail — Anchor (last seat) | Roll so others fire | +50% of the roll's crew cash per other crew member who fired | [ ] | [ ] | |
| 48 | CREW-48 | Palindrome 🔄 | Preset: Rail — Palindrome | Win a roll; then drag two crew out of order and win again | ×2 while the types read the same both ways; nothing once broken | [ ] | [ ] | |
| 49 | CREW-49 | Ringleader 🎪 | Preset: Rail — Ringleader | Roll 3+3; then a new preset run and seven out (3+4) twice | Point Hit: everyone fires; 7-out: the Floor Walker refunds even after it's spent this shooter | [ ] | [ ] | |
| 50 | CREW-50 | Insomniac 🥱 | Preset: Rail — Insomniac + Bookkeeper + Pressure Cooker | Roll blanks (5+3, 4+1…) | Counters tick twice per blank; the Pressure Cooker releases on the 3rd blank | [ ] | [ ] | |
| 51 | CREW-51 | Martyr ⚰️ | Preset: Rail — Martyr | Roll 3+4 | 7-out becomes a blank; shooter kept; Martyr leaves; neighbours +25% | [ ] | [ ] | |
| 52 | CREW-52 | Scapegoat 🐐 | Preset: Boss — Le Prix vs the Scapegoat | Roll a few come-outs | Always charmed; paid hazard pay (0.1× max bet) each roll under the glass | [ ] | [ ] | |
| — | CREW-PARKED | Getaway Driver / Bail Bondsman / Fixer | Any pub; the roster | Look for them | **Never** appear anywhere (parked) | [ ] | [ ] | |

---

## 4. Memory badges

Small counters on portraits (top-right; a Martyr's boost top-left). They should update **right after each roll's animation**, without a reload.

### MEM-01 — Loan Shark debt
- **Preset:** Rail — Loan Shark. **Steps:** Roll a come-out (e.g. 2+2).
- **Expected:** A red "−$X" badge appears (what you'll owe: the loan ×1.5). It grows with each come-out; it's gone after the marker clears.
- [ ] Pass · [ ] Fail — Notes:

### MEM-02 — Arsonist's stored burn
- **Preset:** Combo — Burn It Down. **Expected:** 🔥×2.00 badge on arrival; win a roll → it lands and the badge disappears.
- [ ] Pass · [ ] Fail — Notes:

### MEM-03 — Collector grows
- **Preset:** Rail — Collector. **Expected:** ×1.40 → ticks up roll by roll; the badge pops when it changes.
- [ ] Pass · [ ] Fail — Notes:

### MEM-04 — Apprentice count
- **Preset:** Rail — Apprentice. **Expected:** 14/15 on arrival.
- [ ] Pass · [ ] Fail — Notes:

### MEM-05 — Streaker streak
- **Preset:** Rail — Streaker. **Expected:** 4🔥 on arrival; changes with busy / quiet rolls.
- [ ] Pass · [ ] Fail — Notes:

### MEM-06 — Cannibal meals
- **Preset:** Rail — Cannibal carrying the Shark + Holly. **Expected:** 🍖2.
- [ ] Pass · [ ] Fail — Notes:

### MEM-07 — Martyr's boost
- **Preset:** Rail — Martyr → roll 3+4. **Expected:** Green "+25%" on the Shark and Holly (top-left), staying on them; hovering shows "Boosted +25% for good".
- [ ] Pass · [ ] Fail — Notes:

---

## 5. Rail moments

What happens to the rail after a roll plays over the seats **after the cascade finishes** (never before the crew member's own flash).

### MOM-01 — The Martyr leaves
- **Preset:** Rail — Martyr. **Steps:** Roll 3+4.
- **Expected:** The Martyr flashes first, *then* their seat empties with ⚰️ rising, "Go on without me.", "SHOOTER SAVED", a bell; +25% floats off both neighbours.
- [ ] Pass · [ ] Fail — Notes:

### MOM-02 — The Apprentice graduates
- **Preset:** Rail — Apprentice. **Steps:** Roll 3+3.
- **Expected:** After the Shark's flash: "I'm you now.", "GRADUATED", a ding; the seat now shows the Shark (tooltip says the Shark).
- [ ] Pass · [ ] Fail — Notes:

### MOM-03 — The Loan Shark collects
- **Preset:** Rail — Loan Shark. **Steps:** Roll a come-out or two, then clear the marker — once with a **winning roll**, once with **ADVANCE** (D-1 fixed: both collect).
- **Expected:** At the clear: 🦈 "Pay up." −$X, ka-ching; bankroll drops by the debt ×1.5; the roll log lists the collection.
- [ ] Pass · [ ] Fail — Notes:

### MOM-04 — The Loan Shark can't be paid
- **Steps:** As MOM-03, but set the bankroll so you can't cover the debt.
- **Expected:** "We're done here." — they take what's there and **leave** the rail.
- [ ] Pass · [ ] Fail — Notes:

### MOM-05 — The hire flourish
- **Preset:** Pub — synergy card + Buy Another Round. **Steps:** ADVANCE → hire a Wingman or Hype Man → let the next marker's intro play.
- **Expected:** After the intro, their prop (🤜 / 🎤) pops on their seat with its sound — not hidden behind the intro.
- [ ] Pass · [ ] Fail — Notes:

### MOM-06 — Moments never block play
- **Steps:** During any moment above, try to roll immediately afterwards.
- **Expected:** The roll button works as normal once the cascade has finished; the moment fades on its own.
- [ ] Pass · [ ] Fail — Notes:

---

## 6. Barks

### BARK-01 — Neighbour names
- **Preset:** Rail — The Feedback Loop. **Steps:** Roll 6+3 a few times (watch the first link) and Rail — Feedback core (3 crew — all three bark).
- **Expected:** "Got you, Lookout!" · "Wingman's paying! MAKE NOISE!".
- [ ] Pass · [ ] Fail — Notes:

### BARK-02 — Understudy / Roadie name their neighbour
- **Preset:** Understudy · Shark · Middle Child · Holly · Roadie → roll 3+3.
- **Expected:** "I know Shark's lines." · "One more time, Holly!".
- [ ] Pass · [ ] Fail — Notes:

### BARK-03 — No neighbour → the plain line
- **Setup:** Custom: crew Wingman alone in seat 1.
- **Expected:** If they ever bark, it's the plain line — never "Got you, null!" or an empty name.
- [ ] Pass · [ ] Fail — Notes:

### BARK-04 — Moment lines
- **Steps:** Collector preset (watch for a ×0.25 step: "×1.50. Lovely."); Streaker preset → a quiet roll ("…cold."); Burn It Down → win ("Told you.").
- **Expected:** Each line appears over that crew member's seat after the roll.
- [ ] Pass · [ ] Fail — Notes:

### BARK-05 — Le Prix moment lines
- **Steps:** Boss — Le Prix vs the Scapegoat (first charm: "Always me."); Boss — Le Prix vs the Bodyguard ("Hands off." when the charm lands on them).
- **Expected:** Said once when the charm **arrives**, not every roll.
- [ ] Pass · [ ] Fail — Notes:

### BARK-06 — A known combo replaces its chain's barks
- **Steps:** Dev Panel → Discover every combo. Rail — The Feedback Loop → roll 6+3.
- **Expected:** The chain plays **without barks**; afterwards the combo's name flashes small over the rail.
- [ ] Pass · [ ] Fail — Notes:

### BARK-07 — Mimic copies keep the copied line
- **Setup:** As REG-02. **Expected:** The Mimic barks the Shark's line, unnamed.
- [ ] Pass · [ ] Fail — Notes:

---

## 7. The pub

### PUB-01 — The ★ SYNERGY card leads the draft
- **Preset:** Pub — synergy card + Buy Another Round → ADVANCE.
- **Expected:** One card has a gold ★ SYNERGY frame — a crew member who works with someone on your rail (Lookout / Ace / Close Call are seated, so likely the Wingman or Hype Man).
- [ ] Pass · [ ] Fail — Notes:

### PUB-02 — No partner names until you've seen the pairing
- **Steps:** With a reset Combo Book (SET-04), look at the synergy card.
- **Expected:** **No** "WORKS WITH" line — just the frame.
- [ ] Pass · [ ] Fail — Notes:

### PUB-03 — Names + seat once seen
- **Steps:** Dev Panel → See every pairing → re-enter the pub (new preset run).
- **Expected:** Cards show "WORKS WITH: LOOKOUT · SEAT TO THEIR RIGHT" (several partners: "LOOKOUT (RIGHT) · …").
- [ ] Pass · [ ] Fail — Notes:

### PUB-04 — Buy Another Round prices
- **Preset:** Pub — synergy card + Buy Another Round → ADVANCE.
- **Steps:** Buy rounds until it stops.
- **Expected:** $15 → $30 → $60 (each "(n LEFT)"), then "BAR'S CLOSED". Pour + clink, "🍺 ANOTHER ROUND!", cards deal in one after another, bankroll drops each time. Each re-draw leads with a synergy card again.
- [ ] Pass · [ ] Fail — Notes:

### PUB-05 — Refresh never re-rolls
- **Steps:** Mid-pub (after buying a round), refresh the page.
- **Expected:** The same cards and the same round count come back.
- [ ] Pass · [ ] Fail — Notes:

### PUB-06 — No rounds at the opening pub
- **Steps:** Start a real run.
- **Expected:** No Buy Another Round button at the opening pub.
- [ ] Pass · [ ] Fail — Notes:

### PUB-07 — Can't buy yourself short
- **Steps:** At a pub, set the bankroll (Dev Panel) so a round would leave less than the next table's minimum bet.
- **Expected:** The button is disabled / the round is refused.
- [ ] Pass · [ ] Fail — Notes:

### PUB-08 — Hire from a re-drawn draft
- **Steps:** Buy a round, then hire one of the new cards.
- **Expected:** Hire succeeds; the next marker starts with them seated.
- [ ] Pass · [ ] Fail — Notes:

### PUB-09 — Firing a Loan Shark you owe collects
- **Steps:** Rail — Loan Shark → roll a come-out (debt) → reach a pub → hold-to-fire ✕ the Loan Shark.
- **Expected:** Bankroll drops by the debt ×1.5; the seat empties.
- [ ] Pass · [ ] Fail — Notes:

### PUB-10 — Feeding the Cannibal
- **Preset:** Pub — feed the Cannibal → ADVANCE.
- **Steps:** Tap "🍖 FEED THE CANNIBAL · SHARK" → it asks "EAT SHARK FOR GOOD? TAP AGAIN" (try NO first, then confirm).
- **Expected:** NO cancels. Confirm: the Shark's seat empties, "Delicious." line, Cannibal badge 🍖1.
- [ ] Pass · [ ] Fail — Notes:

### PUB-11 — One meal a visit (even after a round)
- **Steps:** After PUB-10, look for the feed button; buy a round; look again.
- **Expected:** The button is gone both times.
- [ ] Pass · [ ] Fail — Notes:

### PUB-12 — The Cannibal won't eat everyone
- **Setup:** Custom transition entry with crew Cannibal · Mechanic (or · Understudy), Ignore unlocks → ADVANCE.
- **Expected:** No feed button (Dice crew / copiers are inedible).
- [ ] Pass · [ ] Fail — Notes:

### PUB-13 — Starter-only first pubs include the new Starters
- **Steps:** Real run → the opening pub and the pub after marker 1.
- **Expected:** Only Starters — which can now include the Wingman, the Hype Man and the Union Rep.
- [ ] Pass · [ ] Fail — Notes:

### PUB-14 — Late pieces stay late
- **Steps:** With all crew unlocked (Dev Panel → Crew unlocks → All → Apply), play pubs on Floors 1–3.
- **Expected:** No Epic rail crew (Understudy, Alchemist, Collector, Loner, Palindrome) before Floor 4–5; no Legendaries (Cannibal, Ringleader) before Floor 6–7.
- [ ] Pass · [ ] Fail — Notes:

---

## 8. Boss interplay

### BOSS-01 — Le Prix always charms the Scapegoat
- **Preset:** Boss — Le Prix vs the Scapegoat. **Steps:** Several come-outs (4+3 re-picks).
- **Expected:** The glass always holds the Scapegoat; the Shark and Holly keep firing; hazard pay each roll the goat is under glass.
- [ ] Pass · [ ] Fail — Notes:

### BOSS-02 — Le Prix vs the Bodyguard
- **Preset:** Boss — Le Prix vs the Bodyguard. **Expected:** Only the Bodyguard is ever charmed.
- [ ] Pass · [ ] Fail — Notes:

### BOSS-03 — A charm breaks a chain
- **Setup:** Custom: Le Prix (marker 8), crew Lookout · Wingman · Hype Man; Dev Panel → charm the Wingman (boss counter = slot 1).
- **Steps:** Roll 6+3.
- **Expected:** The Lookout fires; the Hype Man does **not** (their left neighbour, the Wingman, is under the glass — the chain is broken).
- [ ] Pass · [ ] Fail — Notes:

### BOSS-04 — The Emissary's blackout vs the Bodyguard
- **Preset:** Boss — Emissary blackout vs Bodyguard + Scapegoat.
- **Expected:** The rail is dark (NO SIGNAL) except Ace and Holly, who keep firing (a roll late); the dark Scapegoat is paid hazard pay.
- [ ] Pass · [ ] Fail — Notes:

### BOSS-05 — Sarge's clock and the Insomniac (the trap)
- **Preset:** Boss — Sarge's clock vs the Insomniac. **Steps:** Roll one blank (5+3).
- **Expected:** TIME'S UP on that blank (it counted twice).
- [ ] Pass · [ ] Fail — Notes:

### BOSS-06 — The Martyr can't stop TIME'S UP
- **Setup:** Custom: Sarge (marker 5), point 6, boss counter 5, crew Shark · Martyr · Holly.
- **Steps:** Roll a blank.
- **Expected:** TIME'S UP stands; the Martyr does **not** leave.
- [ ] Pass · [ ] Fail — Notes:

### BOSS-07 — The Hierophant escrows rail crew cash
- **Setup:** Custom: Hierophant (marker 14), crew Lookout · Wingman, Ignore unlocks.
- **Steps:** Roll 6+x (Wingman cash) on a non-win, then win.
- **Expected:** The Wingman's cash goes into the offering bowl and is paid out on the win, ×Hype.
- [ ] Pass · [ ] Fail — Notes:

### BOSS-08 — The Commander vs the Fence
- **Setup:** Custom: Commander (marker 20), Hype 3.0, crew Holly · Fence, Ignore unlocks.
- **Steps:** Roll anything.
- **Expected:** The Fence cashes Hype above 2.0× **before** the bleed takes it (crew cash appears; the orbit gauge then bleeds from 2.0×).
- [ ] Pass · [ ] Fail — Notes:

---

## 9. Combos — discovery

Reset the book first (SET-04). For each, the **first** time: "★ COMBO DISCOVERED ★" + the name stamped across the rail with a shine and a chord, **after** the cascade. Dev runs show it **every** time (they never record) — that's expected.

| Test | Combo | Preset | Roll | Expected | Pass | Fail | Notes |
|---|---|---|---|---|---|---|---|
| CMB-01 | The Feedback Loop | Rail — The Feedback Loop | 6+3 | Discovered | [ ] | [ ] | |
| CMB-02 | The Bank | Rail — The Bank | any (e.g. 2+3) | Discovered (Fence cashed 1.0×) | [ ] | [ ] | |
| CMB-03 | Burn It Down | Combo — Burn It Down | a win (4+3 come-out) | Discovered (×2 landed) | [ ] | [ ] | |
| CMB-04 | The Fall Guy | Boss — Le Prix vs the Scapegoat | 4+3 three times | Discovered on the 3rd | [ ] | [ ] | |
| CMB-05 | The Long Shift | Rail — Insomniac + Bookkeeper + Pressure Cooker | three blanks (5+3) | Discovered when the Pressure Cooker releases | [ ] | [ ] | |
| CMB-06 | The Graduate | Rail — Apprentice | 3+3 | Discovered | [ ] | [ ] | |
| CMB-07 | The Mirror Hall | Rail — Understudy · Shark · Middle Child · Holly · Roadie | 3+3 | Discovered | [ ] | [ ] | |
| CMB-08 | The Lone Wolf | Rail — Loner + Whale | a win | Discovered | [ ] | [ ] | |
| CMB-09 | The Glutton | Rail — Cannibal carrying the Shark + Holly | 3+3 | Discovered | [ ] | [ ] | |
| CMB-10 | The Circus | Combo — The Circus | 3+3 | Discovered (4 red sparks) | [ ] | [ ] | |
| CMB-11 | Full House | Combo — Full House | 3+3 | Discovered | [ ] | [ ] | |
| CMB-12 | Two Whales *(secret)* | Combo — secret: Two Whales | 3+3 | Discovered + the Graduate | [ ] | [ ] | |
| CMB-13 | Home-Grown *(secret)* | Combo — secret: Home-Grown | a win | Discovered | [ ] | [ ] | |
| CMB-14 | Last Rites *(secret)* | Combo — secret: Last Rites | 3+4 | Discovered (last shooter saved at the Foreman) | [ ] | [ ] | |

### CMB-15 — Several in one roll play in turn
- **Steps:** Combo — secret: Two Whales → 3+3.
- **Expected:** Two stamps, one after the other (not on top of each other).
- [ ] Pass · [ ] Fail — Notes:

### CMB-16 — A known combo flashes small
- **Steps:** Dev Panel → Discover every combo → replay CMB-01.
- **Expected:** Just "★ THE FEEDBACK LOOP" small over the rail and a quiet chord — no big stamp.
- [ ] Pass · [ ] Fail — Notes:

---

## 10. NEW LINK & seen pairings

### LINK-01 — NEW LINK on a first pairing
- **Steps:** Reset combos + pairings. Rail — The Feedback Loop → 6+3.
- **Expected:** "NEW LINK" (pale gold tag) under the first Wingman and the Hype Man, with a brighter note and bigger burst. **Not** on the second Wingman (same pairing as the Hype Man's).
- [ ] Pass · [ ] Fail — Notes:

### LINK-02 — Dev runs don't record
- **Steps:** Replay LINK-01 in a fresh preset run.
- **Expected:** NEW LINK shows again (dev runs never record). The pub still names no partners.
- [ ] Pass · [ ] Fail — Notes:

### LINK-03 — A real run records, once
- **Steps:** Reset pairings. Start a **real** run; get the Lookout and the Wingman side by side (Lookout left) and roll until a 6 fires the chain. Then fire it again.
- **Expected:** NEW LINK the first time only; the second time just the gold spark.
- [ ] Pass · [ ] Fail — Notes:

### LINK-04 — The pub names that partner afterwards
- **Steps:** After LINK-03, reach a pub where a Wingman / Lookout card shows.
- **Expected:** "WORKS WITH: LOOKOUT · SEAT TO THEIR RIGHT" on a Wingman card (only for the pairing you've seen).
- [ ] Pass · [ ] Fail — Notes:

### LINK-05 — Seat words are right
- **Steps:** Dev Panel → See every pairing; check a few cards: Understudy (left of who they copy), Fence / Alchemist ("after"), Middle Child ("next to"), Cannibal ("left of" the one they eat).
- **Expected:** Seat hints match how each crew member works.
- [ ] Pass · [ ] Fail — Notes:

### LINK-06 — Classic crew never show NEW LINK
- **Steps:** A classic-only rail (REG-01).
- **Expected:** Never a NEW LINK tag.
- [ ] Pass · [ ] Fail — Notes:

---

## 11. The Combo Book screen

### BOOK-01 — Empty book
- **Steps:** Reset combos. How to Play → Crew & Bosses → scroll to COMBOS.
- **Expected:** "COMBOS · 0 / 14 DISCOVERED"; 11 named entries with 🔒 + a riddle; 3 entries "???" + SECRET + a riddle. **No** pieces or "what it does" shown for any undiscovered entry.
- [ ] Pass · [ ] Fail — Notes:

### BOOK-02 — Full book
- **Steps:** Dev Panel → Discover every combo → reopen the screen.
- **Expected:** "14 / 14"; each entry ★, its pieces (🔒 for crew you haven't unlocked), what it does, "Found on Floor 1 · Marker 1".
- [ ] Pass · [ ] Fail — Notes:

### BOOK-03 — A real discovery fills its page
- **Steps:** Reset. In a **real** run, discover one combo (the Feedback Loop is the easiest with Starters once you have 4 seats; otherwise use whatever you can build). Open the book.
- **Expected:** That entry shows the real floor / marker found and a "Best roll $X".
- [ ] Pass · [ ] Fail — Notes:

### BOOK-04 — Best roll climbs
- **Steps:** Fire the same combo again on a bigger winning roll (real run).
- **Expected:** "Best roll" goes up; "Found on" stays the first discovery.
- [ ] Pass · [ ] Fail — Notes:

### BOOK-05 — The book refreshes after a discovery
- **Steps:** Open the book mid-run, close it, discover a combo, reopen.
- **Expected:** The new entry shows without a page reload.
- [ ] Pass · [ ] Fail — Notes:

---

## 12. Unlocks — conditions

These need a **real** run (dev runs never unlock) and an account where the crew is still locked (SET-04). Some are hard to reach by hand; the automated tests cover every condition (`railUnlocks.test.ts`), so mark those **Skipped (automated)** if you can't reach them. When one unlocks you'll see the signature entrance, then the card.

| Test | Crew | Condition | How to try it | Pass | Fail | Skipped (automated) | Notes |
|---|---|---|---|---|---|---|---|
| UNL-33 | Roadie | Discover the Feedback Loop | Real run: Lookout · Wingman · Hype Man · Wingman (needs 4 seats) | [ ] | [ ] | [ ] | |
| UNL-34 | Understudy | The Mimic fires 25 times (across runs) | Real runs with the Mimic; watch progress n / 25 | [ ] | [ ] | [ ] | |
| UNL-35 | Bodyguard | Clear Le Prix with nobody charmed twice | Real run through Floor 3 | [ ] | [ ] | [ ] | |
| UNL-36 | Middle Child | Both neighbours of the centre seat fire on one roll, 10× in a run | Real run, a rail that fires a lot | [ ] | [ ] | [ ] | |
| UNL-37 | Fence | Reach 4.0× Hype | Real run, Hype crew | [ ] | [ ] | [ ] | |
| UNL-38 | Alchemist | 5× max bet of crew cash on one roll | Real run, several cash crew | [ ] | [ ] | [ ] | |
| UNL-39 | Arsonist | Seven out at 3.0× Hype or more | Real run, build Hype then 7-out | [ ] | [ ] | [ ] | |
| UNL-40 | Loan Shark | Clear a marker after dropping below 10% of its target | Real run, nearly bust then recover | [ ] | [ ] | [ ] | |
| UNL-41 | Collector | 100 crew fires in one run | Real run, a busy rail | [ ] | [ ] | [ ] | |
| UNL-42 | Apprentice | One crew member in one seat for a whole floor | Real run: don't move or replace someone for 3 markers | [ ] | [ ] | [ ] | |
| UNL-43 | Streaker | 5 rolls in a row with 3+ crew firing | Real run, 3 crew who fire often | [ ] | [ ] | [ ] | |
| UNL-44 | Cannibal | Discover the Graduate | Real run with an Apprentice (needs it unlocked first) | [ ] | [ ] | [ ] | |
| UNL-45 | Loner | Clear a boss with 2 or fewer crew | Real run: fire crew down to 2 before a boss | [ ] | [ ] | [ ] | |
| UNL-47 | Anchor | Every seat fires on one roll (5+ crew), 3× | Real run with 5 seats | [ ] | [ ] | [ ] | |
| UNL-48 | Palindrome | Clear a marker on a rail whose types read both ways | Real run: e.g. Lookout · Shark · Ace (Dice · Payout · Dice) | [ ] | [ ] | [ ] | |
| UNL-49 | Ringleader | Discover 5 combos | Real runs; progress n / 5 | [ ] | [ ] | [ ] | |
| UNL-50 | Insomniac | One shooter survives 12 rolls | Real run, a long point | [ ] | [ ] | [ ] | |
| UNL-51 | Martyr | Lefty saves 10 shooters (across runs) | Real runs with Lefty; progress n / 10 | [ ] | [ ] | [ ] | |
| UNL-52 | Scapegoat | One crew member charmed 3× in one Le Prix fight | Real run at Floor 3 | [ ] | [ ] | [ ] | |

### UNL-PROG — Progress bars in the roster
- **Steps:** How to Play → Crew & Bosses → find the Understudy, Anchor, Ringleader and Martyr.
- **Expected:** Each locked card shows PROGRESS n / 25, n / 3, n / 5, n / 10, and it moves as you play (real runs).
- [ ] Pass · [ ] Fail — Notes:

---

## 13. Unlocks — delivery

### DEL-01 — Entrance, then the card
- **Steps:** Dev Panel → Account → Crew unlocks → tick "Queue unlock cinematic" → grant the Wingman? (Starters can't be granted) — grant the **Roadie** → Apply.
- **Expected:** The Roadie's signature entrance plays first (amp, cable, feedback squeal), then the unlock card drops in with the rarity banner, unlock condition, quote and description. "GOT IT" closes it.
- [ ] Pass · [ ] Fail — Notes:

### DEL-02 — Several unlocks queue
- **Steps:** Grant two at once (e.g. the Fence and the Loner) with the cinematic box ticked.
- **Expected:** Entrance → card → GOT IT → the next entrance → card.
- [ ] Pass · [ ] Fail — Notes:

### DEL-03 — Granting more than 30 works *(fixed)*
- **Steps:** Crew unlocks → **All** → Apply (34 crew).
- **Expected:** Succeeds ("+34 / −0"); before the fix it failed past 30.
- [ ] Pass · [ ] Fail — Notes:

### DEL-04 — A fresh unlock is guaranteed at the next pub
- **Steps:** Real run: earn an unlock on Floor 2+, then reach the next pub. (A Dev Panel grant does **not** queue a guaranteed card — only a real unlock does.)
- **Expected:** That crew member is in the draft (marked as new).
- [ ] Pass · [ ] Fail — Notes:

### DEL-05 — An early unlock waits for its floor *(new rule)*
- **Steps:** Real run on Floor 1: earn an unlock for a Floor 2+ crew member (e.g. the Fence via 4.0× Hype). Visit the Floor 1 pubs, then the first Floor 2 pub.
- **Expected:** Not offered on Floor 1; offered at the first pub where they're draftable.
- [ ] Pass · [ ] Fail — Notes:

### DEL-06 — Unlocks recap at game over
- **Steps:** After earning unlocks in a real run, end the run.
- **Expected:** The end-of-run unlock recap lists them (as before FB-043).
- [ ] Pass · [ ] Fail — Notes:

---

## 14. Signature entrances

### ENT-01 — All 22 play
- **Steps:** Dev Panel → Preview → Crew entrance → step through **every** crew member (31–52) → Entrance.
- **Expected for each:** about 2.5 s, matching the design (Wingman fist-bumps an empty portrait; Hype Man's MAKE / SOME / NOISE! with crowd; Roadie's amp + squeal; Understudy's curtain + mask; Bodyguard's shades + heart bouncing off; Middle Child squeezes in; Fence's coat → bills; Alchemist's coins → ×; Arsonist's match → ×3; Loan Shark's fin + SIGN HERE; Collector's case; Apprentice's notes + hat; Streaker vs CENSORED; Loner's spotlight + howl; Union Rep's ON STRIKE → UNION; Anchor's drop + shake; Insomniac's eyes + fast clock; Martyr's halo + shattering 7 + candle; Scapegoat's BLAME sticker chewed). Their line shows at the end.
- [ ] Pass · [ ] Fail — Notes (list any that look off):

### ENT-02 — The two Legendaries are full-length
- **Steps:** Preview the Cannibal and the Ringleader.
- **Expected:** ~5 s each. Cannibal: lights dim, a portrait gets one big bite, "…delicious.". Ringleader: big top rises, spotlight, drumroll, "LADIES AND GENTLEMEN…", the whole rail flashes, "EVERYBODY UP!".
- [ ] Pass · [ ] Fail — Notes:

### ENT-03 — The Palindrome reverses
- **Steps:** Preview the Palindrome.
- **Expected:** It plays in, then plays out **exactly backwards** (things leave the way they came, in reverse order).
- [ ] Pass · [ ] Fail — Notes:

### ENT-04 — Pacing and readability
- **Steps:** Watch three or four entrances at normal speed.
- **Expected:** Each beat holds long enough to read; nothing flickers past; the sound lines up with the picture.
- [ ] Pass · [ ] Fail — Notes:

### ENT-05 — Hire flourish sounds
- **Steps:** Dev Panel → Hire flourish sound for a few crew.
- **Expected:** Each plays its short sound (glass clink, cheer, squeal, bite…).
- [ ] Pass · [ ] Fail — Notes:

---

## 15. Help & copy

### COPY-01 — THE RAIL explainer
- **Steps:** How to Play → Crew & Bosses → Your Crew.
- **Expected:** "THE RAIL" box: seating matters; sparks / NEW LINK; ★ SYNERGY and named partners; Buy Another Round; firing; badges; combos → the book. Reads well; nothing contradicts the game.
- [ ] Pass · [ ] Fail — Notes:

### COPY-02 — Tooltips match behaviour (all 22)
- **Steps:** Seat each rail crew member (Scenario Builder) and hover their portrait.
- **Expected:** Real name in the header; text matches CREW-31 … CREW-52; numbers match (0.4× max bet, +0.35 Hype, 2.0× ceiling, ×1.5 per empty seat, 15 fires, …).
- [ ] Pass · [ ] Fail — Notes:

### COPY-03 — Pub cards and roster copy
- **Steps:** Look at rail crew cards in the pub and in How to Play (unlock some first).
- **Expected:** Brief descriptions match the tooltips; unlocked cards show the brief; locked cards show the unlock condition.
- [ ] Pass · [ ] Fail — Notes:

### COPY-04 — Unlock cards
- **Steps:** During DEL-01/02, read each card.
- **Expected:** Condition, quote (in the crew member's voice) and description are right for that crew member; neutral language for crew (they / them).
- [ ] Pass · [ ] Fail — Notes:

### COPY-05 — Combo Book copy
- **Steps:** BOOK-02.
- **Expected:** Names, riddles and "what it does" read well and match what the combo does (secrets especially — edit freely).
- [ ] Pass · [ ] Fail — Notes:

---

## 16. Developer Mode additions

### DEV-01 — 66 presets
- **Steps:** DEV RUN → open the preset list.
- **Expected:** All FB-043 presets are listed (Rail — / Pub — / Boss — / Combo —) and each starts without an error.
- [ ] Pass · [ ] Fail — Notes:

### DEV-02 — Presets keep every crew member *(fixed)*
- **Steps:** Start Rail — The Feedback Loop and the copier preset.
- **Expected:** 4 crew and 5 crew respectively (the Feedback Loop used to lose its second Wingman).
- [ ] Pass · [ ] Fail — Notes:

### DEV-03 — Presets with memory
- **Steps:** Collector / Apprentice / Streaker / Cannibal-carrying / Burn It Down presets.
- **Expected:** Each arrives with its badge already set (×1.40, 14/15, 4🔥, 🍖2, 🔥×2.00).
- [ ] Pass · [ ] Fail — Notes:

### DEV-04 — Combo preview
- **Steps:** Dev Panel → Preview → Combo → pick one → COMBO DISCOVERED; then Known combo.
- **Expected:** The big stamp / the small flash plays over the rail.
- [ ] Pass · [ ] Fail — Notes:

### DEV-05 — Combo Book account controls
- **Steps:** Discover every combo / See every pairing / Reset combos + pairings (each asks to confirm).
- **Expected:** Each does what it says (check the book and a pub card).
- [ ] Pass · [ ] Fail — Notes:

### DEV-06 — Dev runs stay isolated
- **Steps:** On a dev run, do things that would unlock / discover / record (4.0× Hype, a combo, a new pairing).
- **Expected:** The table shows the moments, but the account's unlocks, book and pairings don't change (check How to Play).
- [ ] Pass · [ ] Fail — Notes:

---

## 17. Persistence, refresh & reconnect

### PER-01 — Memory survives a reload
- **Steps:** Rail — Collector → roll a few times → refresh.
- **Expected:** The badge keeps its value.
- [ ] Pass · [ ] Fail — Notes:

### PER-02 — Rail changes survive a reload
- **Steps:** Martyr leaves / Apprentice graduates → refresh.
- **Expected:** The rail after the change (no Martyr; the Apprentice is a Shark); boosts kept.
- [ ] Pass · [ ] Fail — Notes:

### PER-03 — The Fall Guy count survives a reload
- **Steps:** Le Prix vs the Scapegoat → two 4+3 rolls → refresh → one more 4+3.
- **Expected:** The Fall Guy is discovered on that third roll.
- [ ] Pass · [ ] Fail — Notes:

### PER-04 — A refresh mid-cascade
- **Steps:** Rail — The Feedback Loop → roll 6+3 → refresh while the chain is still playing.
- **Expected:** After reload the rail and bankroll are correct (the roll counted once); nothing is stuck.
- [ ] Pass · [ ] Fail — Notes:

### PER-05 — Continue Run
- **Steps:** Real run with rail crew → back to the title screen → Continue Run.
- **Expected:** Crew, badges and the run state come back as they were.
- [ ] Pass · [ ] Fail — Notes:

### PER-06 — Socket drop
- **Steps:** Stop the API briefly mid-run (Ctrl+C the dev server's API or toggle offline), bring it back, roll.
- **Expected:** The app reconnects; rolls still settle (the HTTP path carries the crew and combos too).
- [ ] Pass · [ ] Fail — Notes:

---

## 18. Phone width

Use the browser's device toolbar at ~375 px wide (or a real phone on the LAN).

### PHONE-01 — Sparks and tags
- **Steps:** CHAIN-01 and CHAIN-03.
- **Expected:** Arcs stay on screen; CHAIN ×N / NEW LINK don't cover the slot numbers badly.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-02 — Badges on the end seats
- **Steps:** Rail presets with badges in seats 1 and 5 (e.g. Palindrome / Martyr after a boost).
- **Expected:** Badges fully visible, not clipped by the screen edge.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-03 — Rail moments and COMBO DISCOVERED
- **Steps:** MOM-01 and CMB-01.
- **Expected:** The text fits; long combo names (The Feedback Loop, Burn It Down) don't overflow.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-04 — The pub
- **Steps:** PUB-01, PUB-03, PUB-04, PUB-10.
- **Expected:** ★ SYNERGY tag, WORKS WITH line, the round button and the feed button (incl. the confirm text) all fit without clipping.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-05 — Entrances
- **Steps:** Preview 3–4 entrances incl. the Ringleader and the Loan Shark.
- **Expected:** The stage scales down; text and props stay on screen.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-06 — The Combo Book and THE RAIL box
- **Steps:** BOOK-01 / BOOK-02, COPY-01.
- **Expected:** Readable; no horizontal scrolling.
- [ ] Pass · [ ] Fail — Notes:

### PHONE-07 — The unlock card
- **Steps:** DEL-01 on a phone width.
- **Expected:** Entrance and card fit; GOT IT is reachable.
- [ ] Pass · [ ] Fail — Notes:

---

## 19. Edge cases

### EDGE-01 — 3 runs of one ability a roll
- **Setup:** Custom: Understudy · Shark · Middle Child · Roadie (4 seats), point 6.
- **Steps:** Roll 3+3.
- **Expected:** The Shark's ability runs 3 times (Understudy, own, Middle Child's half); the Roadie adds **nothing** and draws no spark (cap reached — by design).
- [ ] Pass · [ ] Fail — Notes:

### EDGE-02 — Two Roadies don't re-fire each other
- **Setup:** Custom: Holly · Roadie · Roadie.
- **Expected:** Only the first Roadie re-fires Holly.
- [ ] Pass · [ ] Fail — Notes:

### EDGE-03 — The Roadie never re-fires a Dice crew member
- **Setup:** Custom: Lefty · Roadie, point 6 → roll 3+4.
- **Expected:** Lefty saves once; the Roadie doesn't fire.
- [ ] Pass · [ ] Fail — Notes:

### EDGE-04 — The Mimic copying a spent save *(KI-085)*
- **Setup:** Custom: Floor Walker · Mimic, point 6, 2+ shooters.
- **Steps:** Seven out twice in the same shooter; then a new shooter.
- **Expected:** No double refund (KI-086); the Mimic recovers on the next shooter (KI-085).
- [ ] Pass · [ ] Fail — Notes:

### EDGE-05 — The Cannibal eats a save
- **Steps:** Pub — feed the Cannibal, but with Lefty to the Cannibal's right (custom transition entry). Feed, then seven out twice in one shooter.
- **Expected:** The eaten save fires **once per shooter**, at full strength.
- [ ] Pass · [ ] Fail — Notes:

### EDGE-06 — The Apprentice can't learn an Apprentice
- **Setup:** Custom: Apprentice · Apprentice.
- **Expected:** The second never graduates (no badge progress toward it).
- [ ] Pass · [ ] Fail — Notes:

### EDGE-07 — Reordering moves memory with the crew member
- **Steps:** Rail — Collector → drag the Collector to another seat between rolls.
- **Expected:** The ×1.40+ badge moves with them.
- [ ] Pass · [ ] Fail — Notes:

### EDGE-08 — Hiring over a seat with memory
- **Steps:** At a pub, hire someone **over** a Collector or Loan Shark (replace).
- **Expected:** Memory goes with them (badge gone). Hiring over a Loan Shark you owe collects the debt first, like firing (D-2 fixed).
- [ ] Pass · [ ] Fail — Notes:

### EDGE-09 — Board Seat / Cargo Hold slots
- **Steps:** A run with 4 or 5 seats (Floor 5+ preset, e.g. Rail — Loner + Whale).
- **Expected:** The Loner counts the extra empty seats; links work across them; the Anchor's "last seat" is the last *active* seat.
- [ ] Pass · [ ] Fail — Notes:

### EDGE-10 — Rolling fast
- **Steps:** On a busy chain preset, roll again the moment the button re-enables, several times.
- **Expected:** No stuck animations, no out-of-order rail updates, no console errors.
- [ ] Pass · [ ] Fail — Notes:

---

## 20. Release readiness (push day)

Only when everything above is done and the defect log is clear.

- [ ] **REL-01** All categories passed (or failures fixed and re-tested); defect log closed.
- [ ] **REL-02** Automated: `npm run typecheck`, `npm run build`, `npm run test` (shared), `npm run test:integration -w @battlecraps/api` all green.
- [ ] **REL-03** `apps/api/.env` restored to the shared DB line (local line commented) — or confirm you'll leave it local; it's gitignored either way.
- [ ] **REL-04** Migration 0012 (`combo_progress`, `discovered_combos`, `seen_pairings`) — also applied at API startup; confirm the Render deploy log shows "[migrate] combo_progress / discovered_combos / seen_pairings ensured".
- [ ] **REL-05** Render re-seeds crew on deploy → 52 crew in `crew_definitions` after the deploy.
- [ ] **REL-06** Release notes / version bump written for players (what's new: 22 crew, the chain, the pub, the Combo Book).

---

## Defect log

| # | Test ID | What happened | Expected | Severity (blocker / major / minor / polish) | Status | Fix / commit |
|---|---|---|---|---|---|---|
| D-1 | MOM-03 | *(Found while writing this plan.)* Clearing a marker by ADVANCE / auto-collect (the pre-roll auto-clear in `rolls.ts`) never runs the Loan Shark's collection — the debt rides into the next marker. | Every marker clear collects the debt (×1.5). | major (exploit) | **fixed** 2026-10-22 — confirmed in UAT: a Loan Shark build usually clears by ADVANCE (their come-out loans push the bankroll past the target mid-point), so the debt compounded every marker | the pre-roll clear now collects (`rolls.ts`); regression test in `railPhase6.test.ts` |
| D-2 | EDGE-08 | *(Found while writing this plan.)* Hiring someone over a Loan Shark you owe (`recruit.ts`) drops the debt — the same exploit closed for firing in Phase 4. | Replacing them collects first, like firing. | major (exploit) | **fixed** 2026-10-22 | `recruit.ts` collects before the hire; regression test in `railPhase6.test.ts` |
| D-3 | MOM-03 (UAT) | "PAY UP." kept reappearing on the rail with an old amount — the rail moments (and COMBO DISCOVERED) replayed the last moment every time the table re-mounted (after each pub / cinematic). | A moment plays once. | major | **fixed** 2026-10-22 | `RailMoments` / `ComboStamp` remember played moments; restructured to be safe under React StrictMode |
| D-4 | CHAIN-01, CMB-01, UNL-33 | The Feedback Loop can't be built in a real run. Its signature (3 links, each set off by the crew to their left) needs **two Wingmen** — but the pub never offers a crew member already on your rail (duplicates only via the Apprentice) — or a **Roadie**, whose unlock *is* discovering the Feedback Loop (circular). With Starters the longest chain is Lookout → Wingman → Hype Man = 2 links. So the combo and the Roadie are effectively locked. The preset "Rail — The Feedback Loop" is also unrealistic: two Wingmen, and 4 seats at the VFW Hall (4 seats only come after the Executive). | **Agreed fix (to do after testing):** the Feedback Loop = **2 links** — Hype → the Wingman's cash → the Hype Man's Hype — buildable from Starters on Floor 1 with 3 seats, so the Roadie unlocks early as designed. Update `detectCombos` + the sim's check (and check whether the sim's drafts allow duplicates, which would have overstated the rate), the Combo Book copy, the presets (use "Rail — Feedback core"; retire the two-Wingman preset), CHAIN-01 / CMB-01 / UNL-33 in this plan, and the docs. | major (design) | open — deferred until UAT is done | |
| D-5 | CREW-32, early playtests | **Grinder → Hype Man → Wingman breaks the early game** — "I don't have to do anything." The Grinder pays on almost every blank point-phase roll (~2 in 3), so the Hype Man adds +0.35 Hype on nearly every blank, which fires the Wingman's 0.4× max bet cash each time: ~+0.24 Hype per point-phase roll compounding through the shooter, plus steady cash — three Starters, from the first pubs. The Hype Man was designed at +0.2; the Phase 3 sim raised it to +0.35 (combos rarely assembled) and never isolated this trio. | Early floors still take decisions; no three-Starter rail plays itself. Fix chosen from a targeted sim (in progress): revert / lower the Hype Man, Hype Man only on a win's cash, or a per-shooter cap / diminishing returns. | major (balance) | open — deferred until UAT is done. **Sim (2026-10-23, `baselines/fb-043/d5-grinderloop.md`):** once built the trio clears early markers in 8–9 rolls at 96–99% (Starter rails 12–14 rolls) — it plays itself; but a trio-builder's whole run finishes 17.9% vs 16.7% for the classic smart player (assembly takes pub luck; weaker at the bosses, Le Prix 70%) — a feel problem more than a balance break. Lowering the Hype Man barely helps (+0.15 still 10–11 rolls) — the Wingman's cash on every blank is the engine; "only a win's cash" kills the trio (0.1% finish). **Round 2 (`baselines/fb-043/d5-grinderfix.md`) — recommended fix: the Hype Man fires at most once per point** (keep +0.35; resets when the point resolves / on a come-out): the trio drops to Starter pace (14–16 rolls), the Feedback core is untouched (11–13), the all-52 smart player's finish holds (24.3% vs 25.3%). Rejected: Wingman 0.3 / 0.2 (trio still fast, Feedback core weaker, −5 finish at 0.2); Wingman ignores blanks (hurts the Feedback core, −3–4 finish); 2 + 3 together (too much). | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |
| 9 | | | | | | |
| 10 | | | | | | |

## Ideas & changes (not defects)

Things you'd like to tune or change as you play — numbers, copy, pacing, visuals.

| # | Area | Idea | Decision |
|---|---|---|---|
| 1 | Boss — Le Prix (BOSS-01/02, BARK-05) | When she re-picks the **same** crew member there's no indication — they just stay under the glass. Show a repeat beat (fresh heart on the cloche, a dazed shake, an optional ×2 / ×3 repeat tally, a chance-based "…you again" bark; a server `charmRepeated` flag). | Backlog **FB-044** (2026-10-22) |
| 2 | The pub — the Cannibal (PUB-10/11) | The Cannibal should eat the crew member to their right **automatically** at every pub, no confirmation — you're punished for forgetting about them. | Backlog **FB-045** (2026-10-22) |
| 3 | | | |
