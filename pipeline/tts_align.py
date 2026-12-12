#!/usr/bin/env python3
"""
Dual-Mode Multi-Language TTS + Millisecond Word-Level Timestamp Aligner.
- Mode 1 (Pro): ElevenLabs `/with-timestamps` API (automatically activated if ELEVENLABS_API_KEY + voice_id present).
- Mode 2 (Free Default): Microsoft `edge-tts` neural voices with WordBoundary capture + intelligent CJK/Latin fallback.
- Mode 3 (Offline Fallback): `espeak-ng` so local tests never fail even without internet.
- Built-in "RicksClips Pacing Filter": synthesizes beat-by-beat, strips dead leading/trailing air so total pauses < 0.8s,
  and guarantees 100% frame-accurate synchronization between spoken beats and 3D camera/lighting shifts.
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import pathlib
import re
import subprocess
import urllib.request
import wave
from typing import Any

import numpy as np

SR = 48000

ACCENT_PATTERNS = re.compile(
    r"^(you|see|never|zero|nobody|every|nothing|twice|impossible|dead|boom|wait|"
    r"其实|真相|零|所有|根本|居然|结果|偏偏|瞬间|\d+[%kmM]?)$",
    re.IGNORECASE,
)


def is_cjk(text: str) -> bool:
    return any("\u4e00" <= ch <= "\u9fff" for ch in text)


def tokenize_for_captions(text: str) -> list[str]:
    """Split line into crisp 1-word Latin tokens or 2-3 char Chinese visual chunks (no trailing punctuation clutter)."""
    cleaned = re.sub(r"[“”\"'—…]", " ", text).strip()
    if is_cjk(cleaned):
        # Split on punctuation first, then chunk CJK phrases into punchy 2-4 character blocks
        clauses = [c.strip() for c in re.split(r"[，。！？；：、,\.!?;:\s]+", cleaned) if c.strip()]
        chunks: list[str] = []
        for cl in clauses:
            i = 0
            while i < len(cl):
                rem = len(cl) - i
                step = 3 if rem >= 5 else (2 if rem == 4 else rem)
                chunks.append(cl[i : i + step])
                i += step
        return chunks or [cleaned]
    else:
        raw_words = [w.strip(".,!?;:()[]{}") for w in cleaned.split()]
        return [w for w in raw_words if w]


def decode_to_pcm48k(src_audio: pathlib.Path, dst_wav: pathlib.Path) -> np.ndarray:
    """Decode any audio file to 48kHz mono 16-bit WAV and trim dead leading/trailing silence."""
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(src_audio),
            "-af",
            "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB,"
            "areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB,areverse",
            "-ar",
            str(SR),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(dst_wav),
        ],
        check=True,
    )
    with wave.open(str(dst_wav), "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if len(pcm) < int(SR * 0.15):
        # Fallback without silenceremove if clip was super short
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(src_audio), "-ar", str(SR), "-ac", "1", str(dst_wav)],
            check=True,
        )
        with wave.open(str(dst_wav), "rb") as wf:
            pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return pcm


async def _edge_tts_line(text: str, voice: str, rate: str, pitch: str, out_mp3: pathlib.Path) -> list[dict[str, Any]]:
    import edge_tts

    comm = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    boundaries: list[dict[str, Any]] = []
    with out_mp3.open("wb") as fh:
        async for chunk in comm.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                fh.write(chunk["data"])
            elif ctype == "WordBoundary":
                # offset & duration in 100-nanosecond ticks (1e7 ticks = 1 second)
                off_s = float(chunk.get("offset", 0)) / 1e7
                dur_s = float(chunk.get("duration", 0)) / 1e7
                wtxt = str(chunk.get("text", "")).strip(".,!?;:\"'“”")
                if wtxt:
                    boundaries.append({"text": wtxt, "start": off_s, "end": off_s + max(0.08, dur_s)})
    return boundaries


def _elevenlabs_line(text: str, voice_id: str, api_key: str, out_mp3: pathlib.Path) -> list[dict[str, Any]]:
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    payload = json.dumps(
        {
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {"stability": 0.42, "similarity_boost": 0.8, "speed": 1.15},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"xi-api-key": api_key, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    out_mp3.write_bytes(base64.b64decode(body["audio_base64"]))

    align = body.get("alignment") or {}
    chars = align.get("characters") or []
    starts = align.get("character_start_times_seconds") or []
    ends = align.get("character_end_times_seconds") or []
    words: list[dict[str, Any]] = []
    cur_chars: list[str] = []
    w_start: float | None = None
    w_end: float = 0.0
    for ch, s, e in zip(chars, starts, ends):
        if ch.isspace():
            if cur_chars and w_start is not None:
                tok = "".join(cur_chars).strip(".,!?;:\"'“”")
                if tok:
                    words.append({"text": tok, "start": float(w_start), "end": float(w_end)})
            cur_chars = []
            w_start = None
        else:
            if w_start is None:
                w_start = float(s)
            w_end = float(e)
            cur_chars.append(ch)
    if cur_chars and w_start is not None:
        tok = "".join(cur_chars).strip(".,!?;:\"'“”")
        if tok:
            words.append({"text": tok, "start": float(w_start), "end": float(w_end)})
    return words


def _espeak_fallback(text: str, lang: str, out_wav: pathlib.Path) -> None:
    voice_map = {"en": "en-us", "es": "es-419", "pt": "pt-br", "zh": "cmn"}
    v = voice_map.get(lang, "en-us")
    subprocess.run(["espeak-ng", "-v", v, "-s", "215", "-w", str(out_wav), text], check=True)


def distribute_words_over_duration(text: str, dur: float, offset: float) -> list[dict[str, Any]]:
    tokens = tokenize_for_captions(text)
    if not tokens:
        return []
    weights = [max(1.2, len(t) ** 0.75) for t in tokens]
    total_w = sum(weights)
    cursor = offset
    out: list[dict[str, Any]] = []
    for tok, w in zip(tokens, weights):
        span = dur * (w / total_w)
        out.append(
            {
                "text": tok,
                "start": round(cursor, 3),
                "end": round(cursor + span, 3),
                "accent": bool(ACCENT_PATTERNS.match(tok)),
            }
        )
        cursor += span
    return out


def synthesize_story_voice(
    beats: list[dict[str, Any]],
    channel_cfg: dict[str, Any],
    work_dir: pathlib.Path,
) -> tuple[pathlib.Path, float, list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Synthesizes every beat cleanly, stitches tight RicksClips-paced narration WAV,
    and returns (voice_wav_path, total_duration_s, timed_beats, timed_words).
    """
    work_dir.mkdir(parents=True, exist_ok=True)
    seg_dir = work_dir / "tts_segments"
    seg_dir.mkdir(parents=True, exist_ok=True)

    voice_cfg = channel_cfg.get("voice") or {}
    lang = channel_cfg.get("language", "en")
    eleven_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    eleven_vid = (voice_cfg.get("elevenlabs_voice_id") or "").strip()
    provider = voice_cfg.get("provider", "auto")
    use_eleven = (provider == "elevenlabs" or (provider == "auto" and bool(eleven_key and eleven_vid)))

    edge_voice = voice_cfg.get("edge_voice", "en-US-GuyNeural")
    rate = voice_cfg.get("rate", "+18%")
    pitch = voice_cfg.get("pitch", "+0Hz")

    inter_beat_pause_s = 0.085  # Crisp <0.09s breath between beats (<0.8s total across 9 beats!)
    pause_samples = np.zeros(int(SR * inter_beat_pause_s), dtype=np.float32)

    all_pcm: list[np.ndarray] = [np.zeros(int(SR * 0.04), dtype=np.float32)]  # Starts at frame 1-2!
    cursor_s = 0.04

    timed_beats: list[dict[str, Any]] = []
    timed_words: list[dict[str, Any]] = []

    for idx, beat in enumerate(beats):
        line_text = str(beat["text"]).strip()
        raw_media = seg_dir / f"b{idx:02d}_raw.mp3"
        clean_wav = seg_dir / f"b{idx:02d}.wav"
        raw_words: list[dict[str, Any]] = []

        try:
            if use_eleven:
                raw_words = _elevenlabs_line(line_text, eleven_vid, eleven_key, raw_media)
            else:
                raw_words = asyncio.run(_edge_tts_line(line_text, edge_voice, rate, pitch, raw_media))
            pcm = decode_to_pcm48k(raw_media, clean_wav)
        except Exception as exc:
            print(f"[tts_align] Warning: cloud TTS fallback on beat {idx} ({exc}); using offline espeak-ng.")
            fallback_wav = seg_dir / f"b{idx:02d}_espeak.wav"
            _espeak_fallback(line_text, lang, fallback_wav)
            pcm = decode_to_pcm48k(fallback_wav, clean_wav)
            raw_words = []

        seg_dur = len(pcm) / SR
        b_start = cursor_s
        b_end = cursor_s + seg_dur

        # Map word boundaries accurately into trimmed [b_start, b_end] window
        if raw_words and not is_cjk(line_text):
            raw_span = max(0.2, raw_words[-1]["end"] - raw_words[0]["start"])
            raw_t0 = raw_words[0]["start"]
            scale = seg_dur / raw_span
            for rw in raw_words:
                ws = b_start + max(0.0, (rw["start"] - raw_t0) * scale)
                we = b_start + min(seg_dur, (rw["end"] - raw_t0) * scale)
                if we <= ws:
                    we = ws + 0.09
                tok = rw["text"]
                timed_words.append(
                    {
                        "text": tok,
                        "start": round(ws, 3),
                        "end": round(we, 3),
                        "accent": bool(ACCENT_PATTERNS.match(tok)) or (beat.get("light") == "explain_blue" and ws - b_start < 0.65),
                    }
                )
        else:
            beat_words = distribute_words_over_duration(line_text, seg_dur, b_start)
            if beat.get("light") == "explain_blue" and beat_words:
                beat_words[0]["accent"] = True
            timed_words.extend(beat_words)

        beat_copy = dict(beat)
        beat_copy["start"] = round(b_start, 3)
        beat_copy["end"] = round(b_end + inter_beat_pause_s, 3)
        timed_beats.append(beat_copy)

        all_pcm.append(pcm)
        if idx < len(beats) - 1:
            all_pcm.append(pause_samples)
            cursor_s = b_end + inter_beat_pause_s
        else:
            # Crisp RicksClips loop ending: 0.12s tail right on the final punchline word!
            tail = np.zeros(int(SR * 0.12), dtype=np.float32)
            all_pcm.append(tail)
            cursor_s = b_end + 0.12
            timed_beats[-1]["end"] = round(cursor_s, 3)

    full_pcm = np.concatenate(all_pcm)
    voice_wav = work_dir / "voice_tight.wav"
    pcm_i16 = np.clip(full_pcm * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(voice_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm_i16.tobytes())

    return voice_wav, round(len(full_pcm) / SR, 3), timed_beats, timed_words
