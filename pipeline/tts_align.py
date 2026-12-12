#!/usr/bin/env python3
"""
Continuous Single-Pass English Narration Engine + Smart Acoustic Dead-Air Compressor + Cue-Phrase Aligner.

Why this fixes choppy pauses:
  Instead of synthesizing beats one-by-one (which breaks sentence intonation and creates awkward gaps),
  we synthesize the ENTIRE English script in ONE unbroken monologue pass:
    - Pro mode (~$0.15/short): ElevenLabs `/with-timestamps` (exact character/word boundaries)
    - Free default: Microsoft `edge-tts` neural storytelling voice (`en-US-AndrewMultilingualNeural` etc.)
    - Offline fallback: `espeak-ng`
  Then we smoothly compress ONLY excessive dead silence (> max_silence_s) down to a crisp natural breath
  (keep_silence_s, ~0.06s) using cosine crossfades and remap every single word timestamp mathematically.
  Finally, all 20-28 visual beats anchor 2 frames (0.066s) BEFORE their target spoken cue phrase!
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

ACCENT_WORDS = re.compile(
    r"^(you|see|spike|zero|nobody|every|nothing|insane|crash|crashed|crashes|thirty|one|ten|twenty|"
    r"dead|never|twice|impossible|back|red|yellow|peltzman|effect|stop|stops|\d+)$",
    re.IGNORECASE,
)


def _norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", w.lower())


def _decode_pcm48k(src: pathlib.Path, dst_wav: pathlib.Path) -> np.ndarray:
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(src),
            "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
            str(dst_wav),
        ],
        check=True,
    )
    with wave.open(str(dst_wav), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def _write_mono_wav(path: pathlib.Path, pcm: np.ndarray) -> None:
    i16 = np.clip(pcm * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(i16.tobytes())


async def _edge_tts_continuous(
    text: str, voice: str, rate: str, pitch: str, out_mp3: pathlib.Path
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    import edge_tts

    last_err: Exception | None = None
    for attempt in range(3):
        try:
            comm = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch)
            word_events: list[dict[str, Any]] = []
            sent_events: list[dict[str, Any]] = []
            with out_mp3.open("wb") as fh:
                async for chunk in comm.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        fh.write(chunk["data"])
                    elif ctype == "WordBoundary":
                        s = float(chunk.get("offset", 0)) / 1e7
                        d = float(chunk.get("duration", 0)) / 1e7
                        txt = str(chunk.get("text", "")).strip(".,!?;:\"'“”—-")
                        if txt:
                            word_events.append({"text": txt, "start": s, "end": s + max(0.06, d)})
                    elif ctype == "SentenceBoundary":
                        s = float(chunk.get("offset", 0)) / 1e7
                        d = float(chunk.get("duration", 0)) / 1e7
                        txt = str(chunk.get("text", "")).strip()
                        if txt:
                            sent_events.append({"text": txt, "start": s, "end": s + max(0.15, d)})
            if out_mp3.stat().st_size > 1000:
                return word_events, sent_events
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(1.0 + attempt)
    raise RuntimeError(f"Edge-TTS failed after 3 attempts: {last_err}")


def _elevenlabs_continuous(
    text: str, voice_id: str, model_id: str, api_key: str, out_mp3: pathlib.Path
) -> list[dict[str, Any]]:
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    payload = json.dumps(
        {
            "text": text,
            "model_id": model_id or "eleven_turbo_v2_5",
            "voice_settings": {"stability": 0.40, "similarity_boost": 0.82, "style": 0.35, "speed": 1.12},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"xi-api-key": api_key, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    out_mp3.write_bytes(base64.b64decode(body["audio_base64"]))

    align = body.get("alignment") or {}
    chars = align.get("characters") or []
    starts = align.get("character_start_times_seconds") or []
    ends = align.get("character_end_times_seconds") or []
    words: list[dict[str, Any]] = []
    cur: list[str] = []
    ws: float | None = None
    we: float = 0.0
    for ch, s, e in zip(chars, starts, ends):
        if ch.isspace():
            if cur and ws is not None:
                tok = "".join(cur).strip(".,!?;:\"'“”—")
                if tok:
                    words.append({"text": tok, "start": float(ws), "end": float(we)})
            cur, ws = [], None
        else:
            if ws is None:
                ws = float(s)
            we = float(e)
            cur.append(ch)
    if cur and ws is not None:
        tok = "".join(cur).strip(".,!?;:\"'“”—")
        if tok:
            words.append({"text": tok, "start": float(ws), "end": float(we)})
    return words


def _expand_sentences_to_words(sent_events: list[dict[str, Any]], full_text: str, total_dur: float) -> list[dict[str, Any]]:
    """Fallback proportional syllable-weighted word timing inside accurate SentenceBoundary windows."""
    if not sent_events:
        sent_events = [{"text": full_text, "start": 0.05, "end": max(0.5, total_dur - 0.1)}]

    words: list[dict[str, Any]] = []
    for se in sent_events:
        raw_tokens = [w.strip(".,!?;:\"'“”—()") for w in re.split(r"[\s—]+", se["text"])]
        tokens = [w for w in raw_tokens if w]
        if not tokens:
            continue
        # Weight words by phonetic length (vowel groups + character count) for natural sync
        weights = [max(1.0, len(t) ** 0.8 + (0.45 if t.endswith(("ed", "ing", "tion")) else 0.0)) for t in tokens]
        total_w = sum(weights)
        span = max(0.12, se["end"] - se["start"])
        cur = se["start"]
        for tok, wt in zip(tokens, weights):
            d = span * (wt / total_w)
            words.append({"text": tok, "start": cur, "end": cur + d})
            cur += d
    return words


def compress_dead_air(
    pcm: np.ndarray,
    words: list[dict[str, Any]],
    max_silence_s: float = 0.16,
    keep_silence_s: float = 0.06,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    """
    Smoothly shortens ONLY awkward long pauses (> max_silence_s) down to keep_silence_s
    with 10ms cosine crossfades (zero clicks, preserves natural sentence cadence)
    and remaps every word timestamp accurately.
    """
    hop = int(SR * 0.01)  # 10ms analysis frame
    n_frames = len(pcm) // hop
    if n_frames < 10:
        return pcm, words

    rms = np.sqrt(np.mean(pcm[: n_frames * hop].reshape(n_frames, hop) ** 2, axis=1) + 1e-12)
    thresh = max(0.008, float(np.percentile(rms, 85)) * 0.045)
    silent = rms < thresh

    # Find leading & trailing dead air and internal long pauses
    keep_segments: list[tuple[int, int]] = []
    n_tot = len(pcm)

    # First active sound frame (leave crisp 0.03s = ~1 frame intro per STYLE_BIBLE.md!)
    active_idx = np.where(~silent)[0]
    if len(active_idx) == 0:
        return pcm, words
    lead_s = max(0, int(active_idx[0] * hop) - int(SR * 0.03))
    tail_e = min(n_tot, int((active_idx[-1] + 1) * hop) + int(SR * 0.10))

    max_sil_frames = int(max_silence_s / 0.01)
    keep_sil_samples = int(keep_silence_s * SR)
    xfade = int(SR * 0.012)

    cur_start = lead_s
    i = active_idx[0]
    end_f = active_idx[-1]
    while i <= end_f:
        if silent[i]:
            j = i
            while j <= end_f and silent[j]:
                j += 1
            if (j - i) > max_sil_frames:
                # Cut out excess silence in the middle of the gap, preserving smooth keep_sil_samples
                gap_s = i * hop
                gap_e = j * hop
                cut_left = min(gap_e, gap_s + keep_sil_samples // 2)
                cut_right = max(cut_left, gap_e - keep_sil_samples // 2)
                if cut_right > cut_left + xfade * 2:
                    keep_segments.append((cur_start, cut_left))
                    cur_start = cut_right
            i = j
        else:
            i += 1
    keep_segments.append((cur_start, tail_e))

    # Stitch segments with smooth cosine crossfade & build exact sample-time remap table
    out_chunks: list[np.ndarray] = []
    remap_table: list[tuple[float, float, float]] = []  # (orig_start_s, orig_end_s, new_start_s)
    out_cursor = 0

    for seg_idx, (s0, s1) in enumerate(keep_segments):
        chunk = pcm[s0:s1].copy()
        if len(chunk) == 0:
            continue
        if seg_idx > 0 and len(out_chunks) > 0 and len(out_chunks[-1]) > xfade and len(chunk) > xfade:
            fade_out = 0.5 * (1.0 + np.cos(np.linspace(0, np.pi, xfade, dtype=np.float32)))
            fade_in = 1.0 - fade_out
            out_chunks[-1][-xfade:] = out_chunks[-1][-xfade:] * fade_out + chunk[:xfade] * fade_in
            remap_table.append((s0 / SR, s1 / SR, (out_cursor - xfade) / SR))
            out_chunks.append(chunk[xfade:])
            out_cursor += len(chunk) - xfade
        else:
            remap_table.append((s0 / SR, s1 / SR, out_cursor / SR))
            out_chunks.append(chunk)
            out_cursor += len(chunk)

    tight_pcm = np.concatenate(out_chunks)
    tight_dur = len(tight_pcm) / SR

    def remap_t(orig_t: float) -> float:
        for os0, os1, ns0 in remap_table:
            if orig_t <= os0:
                return max(0.0, ns0)
            if os0 <= orig_t <= os1:
                return min(tight_dur, ns0 + (orig_t - os0))
        return tight_dur

    remapped_words: list[dict[str, Any]] = []
    for w in words:
        ns = remap_t(float(w["start"]))
        ne = remap_t(float(w["end"]))
        if ne <= ns + 0.04:
            ne = min(tight_dur, ns + 0.08)
        remapped_words.append(
            {
                "text": w["text"],
                "start": round(ns, 3),
                "end": round(ne, 3),
                "accent": bool(ACCENT_WORDS.match(w["text"])),
            }
        )

    return tight_pcm, remapped_words


def align_beats_to_cues(
    beats: list[dict[str, Any]], words: list[dict[str, Any]], total_dur: float
) -> list[dict[str, Any]]:
    """
    Anchors each of the 20-28 visual beats to its exact spoken `"cue"` phrase in the continuous narration,
    firing 2 frames (0.066s) BEFORE the spoken word per measured motion.md!
    """
    norm_words = [_norm_word(w["text"]) for w in words]
    search_cursor = 0
    beat_starts: list[float] = []

    for idx, beat in enumerate(beats):
        if idx == 0:
            beat_starts.append(0.0)
            continue
        cue = str(beat.get("cue") or "").strip()
        cue_tokens = [_norm_word(t) for t in cue.split() if _norm_word(t)]
        found_idx: int | None = None

        if cue_tokens and norm_words:
            n_c = len(cue_tokens)
            for wi in range(search_cursor, len(norm_words) - n_c + 1):
                if norm_words[wi : wi + n_c] == cue_tokens:
                    found_idx = wi
                    break
            # Soft fallback: match first content word if punctuation/contraction differed slightly
            if found_idx is None:
                key = max(cue_tokens, key=len)
                for wi in range(search_cursor, len(norm_words)):
                    if norm_words[wi] == key or key in norm_words[wi]:
                        found_idx = wi
                        break

        if found_idx is not None:
            # Fire acting beat 2 frames (0.066s) ahead of spoken word onset!
            t_start = max(beat_starts[-1] + 0.35, words[found_idx]["start"] - 0.066)
            search_cursor = found_idx + 1
            beat_starts.append(round(t_start, 3))
        else:
            # Even interpolation fallback if cue wasn't matched
            est = (idx / max(1, len(beats))) * total_dur
            beat_starts.append(round(max(beat_starts[-1] + 0.5, est), 3))

    timed_beats: list[dict[str, Any]] = []
    for i, beat in enumerate(beats):
        b = dict(beat)
        b["start"] = beat_starts[i]
        b["end"] = beat_starts[i + 1] if i + 1 < len(beat_starts) else round(total_dur, 3)
        # Highlight words during the "You see," pivot opener
        if b.get("light") == "explain_blue":
            for w in words:
                if b["start"] <= w["start"] <= b["start"] + 0.8:
                    w["accent"] = True
        timed_beats.append(b)
    return timed_beats


def synthesize_story_voice(
    track: dict[str, Any],
    channel_cfg: dict[str, Any],
    work_dir: pathlib.Path,
) -> tuple[pathlib.Path, float, list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Synthesizes the full continuous English script in ONE pass, compresses only awkward dead air,
    and anchors all rapid 20-28 visual beats directly onto their spoken cue phrases.
    """
    work_dir.mkdir(parents=True, exist_ok=True)
    beats = track.get("beats") or []
    full_script = (track.get("narration") or " ".join(str(b.get("text", "")).strip() for b in beats)).strip()

    voice_cfg = channel_cfg.get("voice") or {}
    eleven_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    eleven_vid = (voice_cfg.get("elevenlabs_voice_id") or "").strip()
    eleven_model = voice_cfg.get("elevenlabs_model", "eleven_turbo_v2_5")
    provider = voice_cfg.get("provider", "auto")
    use_eleven = provider == "elevenlabs" or (provider == "auto" and bool(eleven_key and eleven_vid))

    edge_voice = voice_cfg.get("edge_voice", "en-US-AndrewMultilingualNeural")
    rate = voice_cfg.get("rate", "+12%")
    pitch = voice_cfg.get("pitch", "+0Hz")
    max_sil = float(voice_cfg.get("max_silence_s", 0.16))
    keep_sil = float(voice_cfg.get("keep_silence_s", 0.06))

    raw_mp3 = work_dir / "narration_raw.mp3"
    raw_wav = work_dir / "narration_raw.wav"
    words_raw: list[dict[str, Any]] = []
    sents_raw: list[dict[str, Any]] = []

    try:
        if use_eleven:
            print(f"  [tts] Continuous ElevenLabs pass (voice={eleven_vid}, model={eleven_model})")
            words_raw = _elevenlabs_continuous(full_script, eleven_vid, eleven_model, eleven_key, raw_mp3)
        else:
            print(f"  [tts] Continuous neural Edge-TTS pass (voice={edge_voice}, rate={rate})")
            words_raw, sents_raw = asyncio.run(_edge_tts_continuous(full_script, edge_voice, rate, pitch, raw_mp3))
        pcm_raw = _decode_pcm48k(raw_mp3, raw_wav)
    except Exception as exc:
        print(f"  [tts] Cloud TTS unavailable ({exc}); falling back to offline espeak-ng.")
        es_wav = work_dir / "narration_espeak.wav"
        subprocess.run(["espeak-ng", "-v", "en-us", "-s", "210", "-w", str(es_wav), full_script], check=True)
        pcm_raw = _decode_pcm48k(es_wav, raw_wav)

    raw_dur = len(pcm_raw) / SR
    if not words_raw:
        words_raw = _expand_sentences_to_words(sents_raw, full_script, raw_dur)

    tight_pcm, timed_words = compress_dead_air(pcm_raw, words_raw, max_silence_s=max_sil, keep_silence_s=keep_sil)
    total_dur = round(len(tight_pcm) / SR, 3)

    voice_wav = work_dir / "voice_tight.wav"
    _write_mono_wav(voice_wav, tight_pcm)

    timed_beats = align_beats_to_cues(beats, timed_words, total_dur)
    return voice_wav, total_dur, timed_beats, timed_words
