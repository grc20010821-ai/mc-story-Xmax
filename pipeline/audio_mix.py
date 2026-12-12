#!/usr/bin/env python3
"""
Procedural Copyright-Free Music + Beat-Synced SFX + Sidechain-Ducked -14 LUFS Audio Master Engine.
- Generates distinct BGM signatures per Matrix Channel (pizzicato_march, snare_drive, mystery_pluck, retro_bounce)
  so matrix accounts never trigger duplicate audio fingerprint flags.
- Automatically transitions BGM into a deep atmospheric pulse on the "You see..." (explain_blue) pivot beat!
- Synthesizes beat-accurate SFX (whip-pan whoosh, comic badge pop, crisis impact, "You see..." bass drop, payoff ding).
- Applies smooth speech-envelope sidechain ducking + dynamic voice punch + FFmpeg -14 LUFS loudness normalization.
"""

from __future__ import annotations

import math
import pathlib
import subprocess
import wave
from typing import Any

import numpy as np

SR = 48000


def _read_mono_wav(path: pathlib.Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
        ch = wf.getnchannels()
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    return arr


def _write_stereo_wav(path: pathlib.Path, left: np.ndarray, right: np.ndarray) -> None:
    st = np.stack([left, right], axis=1)
    pcm = np.clip(st * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def _pluck_note(freq: float, dur: float, bright: float = 0.5) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    env = np.exp(-t * (11.0 - bright * 4.0)) * (1.0 - np.exp(-t * 180.0))
    sig = (
        np.sin(2 * math.pi * freq * t)
        + 0.42 * bright * np.sin(2 * math.pi * freq * 2 * t)
        + 0.18 * bright * np.sin(2 * math.pi * freq * 3 * t)
    )
    return (sig * env * 0.35).astype(np.float32)


def _snare_hit(dur: float = 0.09, rng: np.random.Generator | None = None) -> np.ndarray:
    g = rng or np.random.default_rng(42)
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    noise = g.normal(0, 1, n).astype(np.float32)
    body = np.sin(2 * math.pi * 185.0 * np.exp(-t * 24.0) * t)
    return ((noise * np.exp(-t * 38.0) * 0.55 + body * np.exp(-t * 45.0) * 0.45) * 0.25).astype(np.float32)


def _whoosh_sfx(dur: float = 0.24, rng: np.random.Generator | None = None) -> np.ndarray:
    g = rng or np.random.default_rng(7)
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    env = np.sin(np.pi * (t / dur)) ** 1.6
    sweep = np.sin(2 * math.pi * (140 + 420 * (t / dur) * (1 - 0.5 * t / dur)) * t)
    # Soft filtered air swoosh
    noise = g.normal(0, 1, n).astype(np.float32)
    kernel = np.ones(28, dtype=np.float32) / 28.0
    smooth_noise = np.convolve(noise, kernel, mode="same")
    return ((smooth_noise * 0.65 + sweep * 0.25) * env * 0.32).astype(np.float32)


def _pop_sfx() -> np.ndarray:
    dur = 0.075
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    freq = 320 + 540 * (t / dur)
    env = np.exp(-t * 42.0) * (1 - np.exp(-t * 400))
    return (np.sin(2 * math.pi * freq * t) * env * 0.36).astype(np.float32)


def _bass_drop_sfx() -> np.ndarray:
    dur = 0.85
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    phase = 2 * math.pi * (115.0 * t * np.exp(-t * 1.45) + 34.0 * t)
    env = np.exp(-t * 3.2) * (1 - np.exp(-t * 90.0))
    return (np.sin(phase) * env * 0.48).astype(np.float32)


def _impact_sfx(rng: np.random.Generator) -> np.ndarray:
    dur = 0.32
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    thump = np.sin(2 * math.pi * (95 * np.exp(-t * 14) + 38) * t) * np.exp(-t * 10)
    crunch = rng.normal(0, 1, n).astype(np.float32) * np.exp(-t * 22) * 0.35
    return ((thump * 0.75 + crunch) * 0.44).astype(np.float32)


def _ding_sfx() -> np.ndarray:
    dur = 0.55
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    sig = np.sin(2 * math.pi * 1046.5 * t) + 0.35 * np.sin(2 * math.pi * 2093.0 * t)
    env = np.exp(-t * 7.5)
    return (sig * env * 0.28).astype(np.float32)


def _add_clip(buf: np.ndarray, clip: np.ndarray, start_s: float, gain: float = 1.0) -> None:
    i0 = max(0, int(start_s * SR))
    if i0 >= len(buf):
        return
    i1 = min(len(buf), i0 + len(clip))
    buf[i0:i1] += clip[: i1 - i0] * gain


def synthesize_bgm_and_sfx(
    total_dur: float,
    beats: list[dict[str, Any]],
    brand: dict[str, Any],
) -> tuple[np.ndarray, np.ndarray]:
    n_total = int(total_dur * SR) + SR // 4
    music = np.zeros(n_total, dtype=np.float32)
    sfx = np.zeros(n_total, dtype=np.float32)
    rng = np.random.default_rng(1337)

    style = brand.get("music_style", "pizzicato_march")
    bpm = float(brand.get("music_bpm", 124))
    step_s = 60.0 / bpm / 2.0  # Eighth-note grid

    # Distinct minor/dorian scales per channel style
    scales = {
        "pizzicato_march": [146.83, 174.61, 196.00, 220.00, 261.63, 293.66, 349.23],  # D minor
        "snare_drive": [130.81, 155.56, 174.61, 196.00, 233.08, 261.63, 311.13],      # C minor
        "mystery_pluck": [164.81, 196.00, 220.00, 246.94, 293.66, 329.63, 392.00],    # E minor
        "retro_bounce": [138.59, 164.81, 185.00, 207.65, 246.94, 277.18, 329.63],     # C# minor
    }
    notes = scales.get(style, scales["pizzicato_march"])
    pattern = [0, 3, 2, 4, 0, 5, 4, 2]

    # Locate "You see..." explanation window so music shifts mood automatically!
    explain_spans = [(b["start"], b["end"]) for b in beats if b.get("light") == "explain_blue"]
    in_explain = lambda ts: any(s - 0.05 <= ts < e for s, e in explain_spans)

    t_cur = 0.0
    step_idx = 0
    while t_cur < total_dur:
        if in_explain(t_cur):
            # Deep atmospheric mystery pulse during "You see..." reveal
            if step_idx % 4 == 0:
                pad_t = np.arange(int(SR * step_s * 3.8), dtype=np.float32) / SR
                root_f = notes[0] * 0.5
                pad = (
                    0.55 * np.sin(2 * math.pi * root_f * pad_t)
                    + 0.30 * np.sin(2 * math.pi * notes[2] * pad_t)
                    + 0.20 * np.sin(2 * math.pi * notes[4] * pad_t)
                ) * np.sin(np.pi * np.minimum(1.0, pad_t / (step_s * 3.8))) * 0.22
                _add_clip(music, pad.astype(np.float32), t_cur)
        else:
            deg = pattern[step_idx % len(pattern)]
            bright = 0.72 if style == "retro_bounce" else 0.48
            note_clip = _pluck_note(notes[deg], step_s * 0.92, bright=bright)
            _add_clip(music, note_clip, t_cur, gain=0.85 if step_idx % 2 == 0 else 0.58)
            if style in ("pizzicato_march", "snare_drive") and step_idx % 2 == 1:
                _add_clip(music, _snare_hit(rng=rng), t_cur, gain=0.45 if style == "pizzicato_march" else 0.7)
        t_cur += step_s
        step_idx += 1

    # Beat-synced cinematic SFX cues
    prev_light = None
    for idx, b in enumerate(beats):
        bs = float(b["start"])
        if idx > 0:
            _add_clip(sfx, _whoosh_sfx(rng=rng), max(0.0, bs - 0.05), gain=0.75)
        if b.get("badge"):
            _add_clip(sfx, _pop_sfx(), bs + 0.04, gain=0.85)
        if b.get("light") == "explain_blue" and prev_light != "explain_blue":
            _add_clip(sfx, _bass_drop_sfx(), max(0.0, bs - 0.03), gain=0.95)
        if b.get("shot") == "dutch_crisis" or "crash" in str(b.get("world_event", "")):
            _add_clip(sfx, _impact_sfx(rng), bs + 0.12, gain=0.88)
        if idx == len(beats) - 1:
            _add_clip(sfx, _ding_sfx(), max(0.0, float(b["end"]) - 0.45), gain=0.72)
        prev_light = b.get("light")

    return music[: int(total_dur * SR)], sfx[: int(total_dur * SR)]


def build_master_audio(
    voice_wav: pathlib.Path,
    beats: list[dict[str, Any]],
    channel_cfg: dict[str, Any],
    work_dir: pathlib.Path,
) -> pathlib.Path:
    voice = _read_mono_wav(voice_wav)
    n = len(voice)
    total_dur = n / SR

    # Soft tanh punch compression on voice so narration cuts cleanly through phone speakers
    rms = float(np.sqrt(np.mean(voice ** 2)) + 1e-6)
    voice_norm = np.tanh((voice / rms) * 0.28) * 0.82

    music, sfx = synthesize_bgm_and_sfx(total_dur, beats, channel_cfg.get("brand") or {})
    music = music[:n] if len(music) >= n else np.pad(music, (0, n - len(music)))
    sfx = sfx[:n] if len(sfx) >= n else np.pad(sfx, (0, n - len(sfx)))

    # Smooth speech-envelope follower for automatic sidechain ducking (music never drowns out voice!)
    win = int(SR * 0.06)
    abs_v = np.abs(voice_norm)
    env = np.convolve(abs_v, np.ones(win, dtype=np.float32) / win, mode="same")
    speaking = np.clip(env * 5.5, 0.0, 1.0)

    music_duck_gain = 0.34 - 0.18 * speaking   # Ducks cleanly ~6-8 dB under active speech
    sfx_duck_gain = 0.72 - 0.22 * speaking

    # Slight stereo widening on music bed while keeping voice dead-center mono
    shift = int(SR * 0.011)
    music_r = np.roll(music, shift)
    left = voice_norm + music * music_duck_gain + sfx * sfx_duck_gain
    right = voice_norm + music_r * music_duck_gain + sfx * sfx_duck_gain

    pre_wav = work_dir / "mix_pre_lufs.wav"
    master_wav = work_dir / "master_audio.wav"
    _write_stereo_wav(pre_wav, left, right)

    # Broadcast -14 LUFS integrated normalization for YouTube Shorts / TikTok / Douyin
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(pre_wav),
            "-af",
            "loudnorm=I=-14:TP=-1.2:LRA=3.0",
            "-ar",
            str(SR),
            "-ac",
            "2",
            str(master_wav),
        ],
        check=True,
    )
    return master_wav
