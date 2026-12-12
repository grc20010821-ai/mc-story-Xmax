# CLAUDE.md — mc-story-Xmax (v2 English-Only A+B Cinema Factory)

When the user asks you to make a video, write a story, or batch-produce matrix Shorts in this repository:
1. Read `.agents/skills/ricksclips-matrix-factory/SKILL.md` first and follow its autopilot workflow end-to-end without stopping to ask unnecessary questions.
2. Strictly English-only scripts & voiceovers (`en` track with continuous unbroken `"narration"` and 16–26 rapid `"cue"` visual beats). Reference `stories/spike_steering_paradox.json` or `stories/antwerp_vault_heist.json` for the exact v2 JSON schema.
3. Run `python3 matrix.py stills --story stories/<slug>.json --channel us_paradox_lab` first for a 10-second 12-panel full-PBR + 3D Ink + DOF QA storyboard check before full rendering.
4. Render deliverables using `python3 matrix.py render --story stories/<slug>.json --channel us_paradox_lab --quality pro` (or `fission --channels all` for multi-channel English matrix output).
5. Inspect `output/<slug>/<channel_id>/qa_sheet.jpg` to verify beveled GLB props, lighting shift on `"You see,"` (`explain_blue`), and caption legibility before reporting completion.
