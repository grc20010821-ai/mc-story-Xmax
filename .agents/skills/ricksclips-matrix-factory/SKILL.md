---
name: ricksclips-matrix-factory
description: Full-auto English-only A+B Cinema Pipeline for @RicksClips3000-grade 2.5D/3D vertical storytelling Shorts (Blender 4.x beveled GLB assets + AI 3D props + Three.js 3D Ink/DOF/Bloom/ACES post-processing + 22-26 rapid visual beats + continuous single-pass ElevenLabs/Edge narration + -14 LUFS sidechain mix). Activate whenever the user asks to create, script, or batch-render a RicksClips-style English Short.
---

# RicksClips v2 Cinema A+B English Shorts Factory (`mc-story-Xmax`)

Produces **100% English-only, high-RPM US/UK/CA/AU** 9:16 animated storytelling Shorts targeting `@RicksClips3000` visual and pacing quality on the user's **Windows RTX 3070 Ti desktop** (or headless cloud VM).

## Mandatory Quality Laws (Never Violate!)

1. **English Only**: Every script, caption, cover, title, and pinned comment is crisp spoken American English (~215–245 words, 50–60s, ~3.8–4.1 words/sec).
2. **20–26 Rapid Visual Beats (ZERO lingering static shots!)**:
   - Average **2.0–2.6 seconds per beat**. Literally illustrate every clause — never leave a character standing still talking for 5+ seconds!
   - Every beat anchors via `"cue": "<2-3 spoken words>"` directly to ONE continuous `"narration"` monologue (so speech cadence flows naturally with zero awkward per-beat TTS restarts, and visuals fire 2 frames ahead of the spoken word).
3. **6-Step Paradox Story Formula (20/20 Viral Structure)**:
   - **Hook (0–3s)**: State an absurd/paradoxical act as fact in Sentence 1 (NO questions, NO intros).
   - **Setup (3–8s)**: Concrete setting, named/titled everyman, real numbers, present tense.
   - **Escalation + Literal Gags (8–32s)**: 8–12 rapid beats showing doubters mocking with a funny direct quote, failed conventional fixes, crashes/disasters, and the stubborn hero's weird move.
   - **Dramatic Turn (32–40s)**: The counter goes from 0 → 1 → 10 → 30 or the trap springs (`shake: true`, `vfx: "impact_flash"`).
   - **"You see," Midnight-Blue Pivot (40–52s)**: Switch `light: "explain_blue"`, `shot: "explain_spotlight"`, `world_event: "analogy_show"`. Explain the real science/psychology in plain English with an everyday visual analogy.
   - **Ironic Payoff (52–59s)**: Short visual punchline that ends cleanly right on the final word for seamless replay looping.
4. **A+B Asset & Post-Processing Standard**:
   - Use real Blender-crafted beveled PBR `.glb` models in `assets/glb/` (`blender_studio/build_assets.py`).
   - If a story needs a custom centerpiece prop (e.g. medieval rocket cart, vintage spy cat, antique safe), either model it cleanly in `blender_studio/` OR fetch it via `python3 pipeline/ai_prop_bridge.py --tripo "<prompt>" --out assets/glb/custom/<name>.glb` and attach it under `"custom_props"` in the story JSON.
   - Cinema Post-Processing runs automatically (`engine/post_cinema.js`): Screen-Space Depth+Normal 3D Ink Outlines + Shallow DOF Bokeh + Specular Bloom + ACES Warm/Cool Grade + SMAA.

## End-to-End Autopilot Workflow

1. **Fact-check & author** `stories/<slug>.json` with a single continuous `"narration"` + **20–26 `"beats"`** using `stories/spike_steering_paradox.json` as schema reference.
   - Available `shot` presets: `establish_aerial`, `street_wide`, `taxi_front_hero`, `taxi_cabin_close`, `crash_impact_low`, `chief_medium`, `spike_macro_insert`, `workshop_bolt_side`, `mob_crowd_wide`, `office_two_shot`, `doubter_reaction`, `sign_low_tilt`, `explain_spotlight`, `payoff_punch_cu`.
   - Available `light` presets: `warm_day`, `tension_sunset`, `night_bolt`, `explain_blue`.
   - Available v2 puppet `action`s: `idle`, `talk_gesturing`, `walk_bouncy`, `run_panic`, `driving_seat`, `driving_terrified`, `texting_driving`, `bolting_work`, `point_up`, `angry_shout`, `smug_lean`, `shocked_jump`, `facepalm`, `crowd_protest`.
   - Available `mood`s: `neutral`, `deadpan`, `smug`, `mocking`, `nervous`, `angry`, `shocked`, `terrified`.
   - Available `vfx`: `impact_flash`, `speed_lines`; plus `"shake": true` for 6-frame impact kicks.
2. **Mandatory 4-Second Stills QA First**:
   ```bash
   python3 matrix.py stills --story stories/<slug>.json --channel us_paradox_lab --quality standard
   ```
   Inspect `output/<slug>/us_paradox_lab/qa_sheet.jpg` and `cover.jpg` with `view_file`! Fix any clipped heads, blocked props, or overexposure BEFORE full rendering.
3. **Full Cinema Render** (on Windows RTX 3070 Ti, `--quality pro` renders 1080×1920 @ 30fps with hardware D3D11 + NVENC in ~40–60s):
   ```bash
   python3 matrix.py render --story stories/<slug>.json --channel us_paradox_lab --quality pro
   ```
4. Deliver `final_short.mp4`, `cover.jpg`, `qa_sheet.jpg`, and `publish_kit.md`.
