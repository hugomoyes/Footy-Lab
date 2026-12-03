# Training Lab (Footy Lab) · Beta

The coaching side of Footy Lab: plan the training week, run sessions from a phone on the track, and review them against the evidence and the next match. Linked to Club Lab.

## The loop
Club Lab finding (or evidence written here) → coaching priority → session work → assignments → delivered at training → coach takeaway → match check → next week.

## What's in it
- **Week:** Monday to Sunday, AM and PM, built from the club's real 2026 fixture. Week templates (VFL standalone Tue/Thu nights, AFL-aligned VFL, AFL full-time, and VFL and AFL pre-season), copy last week, attention list, opponent form, squad status, actions.
- **Pre-season and rounds:** a pre-season block of up to 20 weeks before round 1 (it stops when the round 1 week starts), with practice matches entered by hand. For a season with no published fixture (VFL 2027), add rounds by hand as they come out. Hand-entered games get a result entry and a match check without stats.
- **Evidence:** the Club Lab inbox (findings an analyst sent to training), every Club Lab finding for the club, and evidence written in Training Lab. Observation kept apart from interpretation.
- **Priorities:** each traced through seven steps: evidence, priority, session work, assigned, delivered, coach takeaway, match check.
- **Program:** sessions with pre-session items (meetings, vision, prep), on-field blocks where lines work side by side (forwards, midfield, backs, rucks, talls, smalls or your own groups), and post-session extras, recovery and debrief. 40+ built-in drills plus club drills.
- **Players:** the full club list with age, height, number and listed position. Lines set by the coach. VFL positions were filled in by hand (`data-src/vfl-positions-2026.csv`); any player still missing one gets a line suggested from 2026 stats, marked "sug". Weekly training status, groups, profiles, coach notes, shared and individual assignments.
- **Run session:** full-screen phone mode. Check-in, pre-session checklist, block-by-block on field with a timer, cues and the group you're coaching, swipe between blocks, log changes, quick notes, coach takeaway per block, wrap-up judgement per priority. The screen stays awake.
- **Review:** planned v delivered by block and group, attendance, notes, what we learned, follow-ups. Match check: the real result and team stats against the season average and last three, Club Lab findings from the match, the coach's judgement, and keep / progress / close for each priority.
- **Data:** backup and restore, sources, and what the data doesn't cover.

## Club Lab link
In Club Lab, open a finding and tick **Send to Training Lab** (who it's for, when, what training could work on, players). It lands in Training Lab's inbox for the same club, competition and season. Training Lab only reads Club Lab's storage keys (`footylab.teamLab.v1`, `dam.opponentLab.v3`); it never writes them. Club Lab shows the priority's status on the finding.

## Where data lives
Browser local storage, key `footylab.trainingLab.v1`. Nothing is uploaded. Both labs must be on the same site (same origin) to share data.

## Built-in data
`data/tl-2026.js`, built by `tools/build_tl_data.py` from Club Lab's season packs (`lab/data/*.js`). Re-run it after the packs change:
`python3 training-lab/tools/build_tl_data.py` (from the repo root).

## Not included by design
GPS, load, medical, injury and wellness data. Training status has no reason field.

## Sharing between devices (no server)

- **Players:** Week > Share with players (or Share week on a player's profile). Each player gets a link to `player.html` with their sessions, the blocks they're in, and their tasks. There's also one squad program link for the group chat. The week is packed into the link after the `#`, so it is never sent to a server. It's a snapshot: share again if the plan changes.
- **Analyst to coach:** in Club Lab, a finding marked for training has a *Send link to coach* button. The coach opens the link and the finding lands in their Training Lab inbox, on any device.
- Both use `js/pack.js` (compress, then base64 into the link). Full backups still move whole records between devices (Data tab).
