# CLAUDE.md — mc-story-Xmax (RicksClips 2.5D/3D Matrix Factory)

When the user asks you to make a video, write a story, or batch-produce matrix Shorts in this repository:
1. Read `.agents/skills/ricksclips-matrix-factory/SKILL.md` first and follow its 4-step autopilot workflow end-to-end without stopping to ask unnecessary questions.
2. Reference `stories/spike_steering_paradox.json` or `stories/storm_oil_sailors.json` for the exact declarative JSON schema.
3. Render deliverables using `python3 matrix.py fission --story stories/<slug>.json --channels all --quality pro` (or `python3 matrix.py render --story ... --channel ...`).
4. Inspect `output/<slug>/<channel_id>/qa_sheet.jpg` to verify visual framing, lighting shift on `"You see,"` (`explain_blue`), and caption legibility before reporting completion.
