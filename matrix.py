#!/usr/bin/env python3
"""
mc-story-Xmax: One-Command RicksClips-Style 2.5D/3D Matrix Video Factory.

Commands:
  1. Render a single channel Short:
     python3 matrix.py render --story stories/spike_steering_paradox.json --channel us_paradox_main --quality pro

  2. One-click Multi-Account / Multi-Language Matrix Fission ("一鱼多吃"):
     python3 matrix.py fission --story stories/spike_steering_paradox.json --channels us_paradox_main,es_curioso_latam,cn_kexue_qitan

  3. Unattended Overnight Batch Queue:
     python3 matrix.py batch --channels us_paradox_main,cn_kexue_qitan --quality pro

  4. Visual Lazy-Person Web Studio Dashboard:
     python3 matrix.py studio --port 8765
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import pathlib
import socketserver
import sys
import threading
import time
import urllib.parse
from typing import Any

from pipeline.audio_mix import build_master_audio
from pipeline.render_video import render_short_video, render_stills_only
from pipeline.tts_align import synthesize_story_voice

PROJECT_ROOT = pathlib.Path(__file__).resolve().parent
CHANNELS_PATH = PROJECT_ROOT / "config" / "channels.json"
STORIES_DIR = PROJECT_ROOT / "stories"
OUTPUT_DIR = PROJECT_ROOT / "output"


def load_channels() -> dict[str, dict[str, Any]]:
    data = json.loads(CHANNELS_PATH.read_text(encoding="utf-8"))
    return data.get("channels") or {}


def write_publish_kit(track: dict[str, Any], channel: dict[str, Any], duration_s: float, out_dir: pathlib.Path) -> pathlib.Path:
    title = track.get("title", "Untitled Short")
    desc = track.get("description", "")
    tags = " ".join(track.get("hashtags") or ["#shorts"])
    pinned = track.get("pinned_comment", "")
    platforms = ", ".join(channel.get("platforms") or ["YouTube Shorts"])

    kit_json = {
        "channel_id": channel["id"],
        "channel_name": channel["name"],
        "language": channel["language"],
        "platforms": channel.get("platforms", []),
        "duration_seconds": duration_s,
        "title": title,
        "description": f"{desc}\n\n{tags}".strip(),
        "hashtags": track.get("hashtags", []),
        "pinned_comment": pinned,
    }
    (out_dir / "publish_kit.json").write_text(json.dumps(kit_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    md = f"""# Publish Kit — {channel['name']} (`{channel['id']}`)

- **Platforms**: {platforms}
- **Language**: `{channel['language']}`
- **Duration**: `{duration_s:.1f}s`
- **Video**: `{(out_dir / 'final_short.mp4').relative_to(PROJECT_ROOT)}`
- **Cover**: `{(out_dir / 'cover.jpg').relative_to(PROJECT_ROOT)}`

## 1. Title
```text
{title}
```

## 2. Description & Hashtags
```text
{desc}

{tags}
```

## 3. Pinned Comment (Boosts Retention & Comments)
```text
{pinned}
```
"""
    md_path = out_dir / "publish_kit.md"
    md_path.write_text(md, encoding="utf-8")
    return md_path


def run_single_render(
    story_path: pathlib.Path,
    channel_id: str,
    quality: str = "pro",
    force: bool = True,
    stills_only: bool = False,
) -> dict[str, Any]:
    channels = load_channels()
    if channel_id not in channels:
        raise ValueError(f"Unknown channel '{channel_id}'. Available: {', '.join(channels.keys())}")
    channel = channels[channel_id]
    lang = channel["language"]

    story = json.loads(story_path.read_text(encoding="utf-8"))
    slug = story.get("slug") or story_path.stem
    tracks = story.get("tracks") or {}
    if lang not in tracks:
        raise ValueError(f"Story '{slug}' has no '{lang}' track (available: {', '.join(tracks.keys())}).")

    track = tracks[lang]
    out_dir = OUTPUT_DIR / slug / channel_id
    final_mp4 = out_dir / "final_short.mp4"
    if final_mp4.exists() and not force and not stills_only:
        print(f"[skip] {slug} -> {channel_id} already exists at {final_mp4}")
        return {"slug": slug, "channel_id": channel_id, "status": "skipped_existing", "video": str(final_mp4.relative_to(PROJECT_ROOT))}

    work_dir = out_dir / "_work"
    work_dir.mkdir(parents=True, exist_ok=True)

    print(f"\n============================================================")
    print(f"🎬 [1/4] Continuous English Voice & Cue Alignment: {slug} -> {channel['name']}")
    print(f"============================================================")
    voice_wav, total_dur, timed_beats, timed_words = synthesize_story_voice(track, channel, work_dir)
    print(f"  [voice] Duration: {total_dur:.2f}s | Rapid Beats: {len(timed_beats)} (avg {total_dur / max(1, len(timed_beats)):.2f}s/beat) | Words: {len(timed_words)}")

    print(f"🎵 [2/4] Procedural Score, Beat SFX & -14 LUFS Sidechain Mix")
    master_wav = build_master_audio(voice_wav, timed_beats, channel, work_dir)

    job_payload = {
        "slug": slug,
        "world_set": story.get("world_set", "city_street"),
        "custom_props": story.get("custom_props") or [],
        "channel": channel,
        "cast": story.get("cast") or {},
        "duration": total_dur,
        "audio_url": "/" + master_wav.relative_to(PROJECT_ROOT).as_posix(),
        "beats": timed_beats,
        "words": timed_words,
    }
    job_path = out_dir / "render_job.json"
    job_path.write_text(json.dumps(job_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    accent_hex = (channel.get("brand") or {}).get("caption_accent", "#ffd400")
    hook_title = track.get("cover_hook") or track.get("title") or slug

    if stills_only:
        print(f"📸 [3/4] Instant 12-Panel Storyboard QA Stills (quality={quality})")
        arts = render_stills_only(PROJECT_ROOT, job_path, out_dir, hook_title, accent_hex, count=12, quality=quality)
        return {
            "slug": slug,
            "channel_id": channel_id,
            "duration": total_dur,
            "beats": len(timed_beats),
            "cover": arts["cover"].relative_to(PROJECT_ROOT).as_posix(),
            "qa_sheet": arts["qa_sheet"].relative_to(PROJECT_ROOT).as_posix(),
        }

    print(f"🎥 [3/4] Cinema 2.5D/3D GLB + PostProcessing Render (quality={quality})")
    artifacts = render_short_video(
        project_root=PROJECT_ROOT,
        job_json_path=job_path,
        master_audio_path=master_wav,
        out_dir=out_dir,
        hook_title=hook_title,
        accent_hex=accent_hex,
        quality=quality,
    )

    print(f"📦 [4/4] Generating Cover & Copy-Paste Publish Kit")
    kit_md = write_publish_kit(track, channel, total_dur, out_dir)

    return {
        "slug": slug,
        "channel_id": channel_id,
        "channel_name": channel["name"],
        "language": lang,
        "duration": total_dur,
        "beats": len(timed_beats),
        "title": track.get("title", ""),
        "video": artifacts["video"].relative_to(PROJECT_ROOT).as_posix(),
        "cover": artifacts["cover"].relative_to(PROJECT_ROOT).as_posix(),
        "qa_sheet": artifacts["qa_sheet"].relative_to(PROJECT_ROOT).as_posix(),
        "publish_kit": kit_md.relative_to(PROJECT_ROOT).as_posix(),
        "job": job_path.relative_to(PROJECT_ROOT).as_posix(),
    }


def cmd_channels(_args: argparse.Namespace) -> int:
    channels = load_channels()
    print(f"Configured Matrix Channels ({len(channels)}):")
    for cid, ch in channels.items():
        plats = ", ".join(ch.get("platforms", []))
        print(f"  - {cid:<18} | [{ch['language']}] {ch['name']:<22} | {ch['niche']} ({plats})")
    return 0


def cmd_render(args: argparse.Namespace) -> int:
    res = run_single_render(pathlib.Path(args.story), args.channel, quality=args.quality, force=True)
    print("\n✅ Render Complete:")
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


def cmd_fission(args: argparse.Namespace) -> int:
    channels = load_channels()
    story_path = pathlib.Path(args.story)
    story = json.loads(story_path.read_text(encoding="utf-8"))
    slug = story.get("slug") or story_path.stem
    available_langs = set((story.get("tracks") or {}).keys())

    if args.channels.strip().lower() == "all":
        target_cids = [cid for cid, ch in channels.items() if ch["language"] in available_langs]
    else:
        target_cids = [c.strip() for c in args.channels.split(",") if c.strip()]

    results = []
    t0 = time.monotonic()
    for cid in target_cids:
        ch = channels.get(cid)
        if not ch:
            print(f"[warn] Skipping unknown channel '{cid}'")
            continue
        if ch["language"] not in available_langs:
            print(f"[warn] Skipping '{cid}' (track '{ch['language']}' not in {story_path.name})")
            continue
        res = run_single_render(story_path, cid, quality=args.quality, force=True)
        results.append(res)

    summary_dir = OUTPUT_DIR / slug
    summary_dir.mkdir(parents=True, exist_ok=True)
    summary_path = summary_dir / "matrix_summary.json"
    summary = {
        "story": slug,
        "elapsed_seconds": round(time.monotonic() - t0, 1),
        "total_rendered": len(results),
        "outputs": results,
    }
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n🚀 Matrix Fission Complete ({len(results)} videos) -> {summary_path}")
    return 0


def cmd_batch(args: argparse.Namespace) -> int:
    channels = load_channels()
    story_files = sorted(pathlib.Path(args.dir).glob("*.json"))
    if not story_files:
        print(f"No story JSON files found in {args.dir}")
        return 1

    if args.channels.strip().lower() == "all":
        target_cids = list(channels.keys())
    else:
        target_cids = [c.strip() for c in args.channels.split(",") if c.strip()]

    rendered = 0
    for sp in story_files:
        story = json.loads(sp.read_text(encoding="utf-8"))
        avail = set((story.get("tracks") or {}).keys())
        for cid in target_cids:
            if cid in channels and channels[cid]["language"] in avail:
                run_single_render(sp, cid, quality=args.quality, force=args.force)
                rendered += 1
    print(f"\n✅ Batch Factory Finished: processed {rendered} channel-video deliverables.")
    return 0


# =====================================================================
# Visual Lazy-Person Web Studio Server (http://127.0.0.1:8765)
# =====================================================================
STUDIO_JOBS: dict[str, dict[str, Any]] = {}


def _scan_existing_outputs() -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    if not OUTPUT_DIR.exists():
        return items
    for kit_file in sorted(OUTPUT_DIR.glob("*/*/publish_kit.json"), reverse=True):
        out_dir = kit_file.parent
        slug = out_dir.parent.name
        cid = out_dir.name
        kit = json.loads(kit_file.read_text(encoding="utf-8"))
        mp4 = out_dir / "final_short.mp4"
        if not mp4.exists():
            continue
        items.append(
            {
                "slug": slug,
                "channel_id": cid,
                "channel_name": kit.get("channel_name", cid),
                "language": kit.get("language", ""),
                "duration": kit.get("duration_seconds", 0),
                "title": kit.get("title", ""),
                "description": kit.get("description", ""),
                "pinned_comment": kit.get("pinned_comment", ""),
                "video_url": "/" + mp4.relative_to(PROJECT_ROOT).as_posix(),
                "cover_url": "/" + (out_dir / "cover.jpg").relative_to(PROJECT_ROOT).as_posix(),
                "qa_url": "/" + (out_dir / "qa_sheet.jpg").relative_to(PROJECT_ROOT).as_posix(),
                "preview_3d_url": f"/engine/index.html?w=540&h=960&preview=1&job=/{(out_dir / 'render_job.json').relative_to(PROJECT_ROOT).as_posix()}",
            }
        )
    return items


class StudioHandler(http.server.SimpleHTTPRequestHandler):
    def _serve_range_file(self, file_path: pathlib.Path) -> None:
        size = file_path.stat().st_size
        rng = self.headers.get("Range", "")
        ctype = self.guess_type(str(file_path))
        if rng.startswith("bytes="):
            spec = rng.replace("bytes=", "").strip().split(",")[0]
            start_s, _, end_s = spec.partition("-")
            start = int(start_s) if start_s else 0
            end = int(end_s) if end_s else size - 1
            end = min(end, size - 1)
            length = max(0, end - start + 1)
            self.send_response(206)
            self.send_header("Content-Type", ctype)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(length))
            self.end_headers()
            with open(file_path, "rb") as f:
                f.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = f.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
            return
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(size))
        self.end_headers()
        with open(file_path, "rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/" or parsed.path == "/studio":
            self.path = "/studio/index.html"
            return super().do_GET()
        if parsed.path == "/api/state":
            channels = load_channels()
            stories = []
            for sp in sorted(STORIES_DIR.glob("*.json")):
                st = json.loads(sp.read_text(encoding="utf-8"))
                stories.append(
                    {
                        "file": sp.relative_to(PROJECT_ROOT).as_posix(),
                        "slug": st.get("slug", sp.stem),
                        "world_set": st.get("world_set", ""),
                        "topic_fact": st.get("topic_fact", ""),
                        "languages": list((st.get("tracks") or {}).keys()),
                    }
                )
            payload = {
                "channels": list(channels.values()),
                "stories": stories,
                "outputs": _scan_existing_outputs(),
                "jobs": list(STUDIO_JOBS.values()),
            }
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        if parsed.path.endswith((".mp4", ".wav", ".mp3")):
            rel = urllib.parse.unquote(parsed.path.lstrip("/"))
            target = (PROJECT_ROOT / rel).resolve()
            if target.is_file() and PROJECT_ROOT.resolve() in target.parents:
                return self._serve_range_file(target)
        return super().do_GET()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/fission":
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            story_rel = body.get("story", "stories/spike_steering_paradox.json")
            cids = body.get("channels") or ["us_paradox_lab"]
            quality = body.get("quality", "standard")
            job_id = f"job_{int(time.time() * 1000)}"
            STUDIO_JOBS[job_id] = {
                "id": job_id,
                "story": story_rel,
                "channels": cids,
                "quality": quality,
                "status": "running",
                "completed": 0,
                "total": len(cids),
                "error": "",
            }

            def _worker() -> None:
                try:
                    for cid in cids:
                        run_single_render(PROJECT_ROOT / story_rel, cid, quality=quality, force=True)
                        STUDIO_JOBS[job_id]["completed"] += 1
                    STUDIO_JOBS[job_id]["status"] = "done"
                except Exception as exc:
                    STUDIO_JOBS[job_id]["status"] = "error"
                    STUDIO_JOBS[job_id]["error"] = str(exc)

            threading.Thread(target=_worker, daemon=True).start()
            raw = json.dumps({"ok": True, "job_id": job_id}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        self.send_error(404)


class ThreadedStudioServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def cmd_studio(args: argparse.Namespace) -> int:
    handler = functools.partial(StudioHandler, directory=str(PROJECT_ROOT))
    srv = ThreadedStudioServer(("0.0.0.0", args.port), handler)
    print(f"✨ Matrix Lazy Studio running at http://localhost:{args.port}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Studio.")
    return 0


def cmd_stills(args: argparse.Namespace) -> int:
    res = run_single_render(pathlib.Path(args.story), args.channel, quality=args.quality, force=True, stills_only=True)
    print("\n📸 Stills QA Complete:")
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


def build_cli() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="mc-story-Xmax v2: Cinema A+B English RicksClips-Style Shorts Factory")
    sub = p.add_subparsers(dest="cmd", required=True)

    sp_ch = sub.add_parser("channels", help="List all configured English channels")
    sp_ch.set_defaults(func=cmd_channels)

    sp_st = sub.add_parser("stills", help="Instant 4-second 12-panel storyboard QA stills before full render")
    sp_st.add_argument("--story", required=True, help="Path to story JSON")
    sp_st.add_argument("--channel", default="us_paradox_lab", help="Channel ID from config/channels.json")
    sp_st.add_argument("--quality", choices=["pro", "standard", "draft"], default="standard")
    sp_st.set_defaults(func=cmd_stills)

    sp_r = sub.add_parser("render", help="Render a full cinema-grade English Short")
    sp_r.add_argument("--story", required=True, help="Path to story JSON (e.g. stories/spike_steering_paradox.json)")
    sp_r.add_argument("--channel", default="us_paradox_lab", help="Channel ID from config/channels.json")
    sp_r.add_argument("--quality", choices=["pro", "standard", "draft"], default="pro")
    sp_r.set_defaults(func=cmd_render)

    sp_f = sub.add_parser("fission", help="Render across selected English niche channels")
    sp_f.add_argument("--story", required=True, help="Path to story JSON")
    sp_f.add_argument("--channels", default="us_paradox_lab", help="Comma-separated channel IDs or 'all'")
    sp_f.add_argument("--quality", choices=["pro", "standard", "draft"], default="pro")
    sp_f.set_defaults(func=cmd_fission)

    sp_b = sub.add_parser("batch", help="Batch-render all story files in a directory")
    sp_b.add_argument("--dir", default="stories", help="Directory containing story JSON files")
    sp_b.add_argument("--channels", default="us_paradox_lab", help="Comma-separated channel IDs or 'all'")
    sp_b.add_argument("--quality", choices=["pro", "standard", "draft"], default="pro")
    sp_b.add_argument("--force", action="store_true", help="Re-render even if final_short.mp4 already exists")
    sp_b.set_defaults(func=cmd_batch)

    sp_s = sub.add_parser("studio", help="Launch interactive Web Studio dashboard")
    sp_s.add_argument("--port", type=int, default=8765)
    sp_s.set_defaults(func=cmd_studio)

    return p


if __name__ == "__main__":
    parser = build_cli()
    ns = parser.parse_args()
    sys.exit(ns.func(ns))
