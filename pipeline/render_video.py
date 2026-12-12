#!/usr/bin/env python3
"""
Cross-platform Headless Chrome WebGL2 -> FFmpeg H.264 MP4 Renderer + Cover & Visual QA Sheet Generator.
Works on macOS, Windows, and headless Linux VMs with zero manual setup.
"""

from __future__ import annotations

import base64
import functools
import http.server
import io
import json
import os
import pathlib
import shutil
import socketserver
import subprocess
import threading
import time
from typing import Any

from PIL import Image, ImageDraw, ImageFont


QUALITY_PRESETS = {
    "pro": {"w": 1080, "h": 1920, "fps": 30},
    "standard": {"w": 720, "h": 1280, "fps": 30},
    "draft": {"w": 432, "h": 768, "fps": 12},
}


def find_chrome_executable() -> str | None:
    env_chrome = os.environ.get("CHROME", "").strip()
    if env_chrome and pathlib.Path(env_chrome).exists():
        return env_chrome
    candidates = [
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for c in candidates:
        if pathlib.Path(c).exists():
            return c
    for which_name in ("google-chrome", "chromium", "chromium-browser"):
        found = shutil.which(which_name)
        if found:
            return found
    return None


class QuietHTTPHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_local_asset_server(project_root: pathlib.Path) -> tuple[ThreadingHTTPServer, int]:
    handler = functools.partial(QuietHTTPHandler, directory=str(project_root))
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def _load_bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    font_candidates = [
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/PingFang.ttc",
        r"C:\Windows\Fonts\msyhbd.ttc",
    ]
    for fp in font_candidates:
        if pathlib.Path(fp).exists():
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                continue
    return ImageFont.load_default()


def build_cover_image(hero_jpeg: bytes, hook_title: str, accent_hex: str, out_cover: pathlib.Path) -> None:
    im = Image.open(io.BytesIO(hero_jpeg)).convert("RGB")
    if im.size != (1080, 1920):
        im = im.resize((1080, 1920), Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(im)

    # Top dark gradient banner for cover hook readability
    overlay = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for y in range(440):
        alpha = int(200 * (1.0 - y / 440.0) ** 1.3)
        od.line([(0, y), (1080, y)], fill=(10, 14, 26, alpha))
    im = Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(im)

    font = _load_bold_font(72)
    words = hook_title.strip()
    # Simple 2-line wrap for cover title
    lines: list[str] = []
    if any("\u4e00" <= ch <= "\u9fff" for ch in words):
        mid = max(1, min(11, (len(words) + 1) // 2))
        lines = [words[:mid], words[mid:22]] if len(words) > 11 else [words]
    else:
        parts = words.split()
        cur = ""
        for p in parts:
            test = f"{cur} {p}".strip()
            if len(test) <= 18 or not cur:
                cur = test
            else:
                lines.append(cur)
                cur = p
        if cur:
            lines.append(cur)
        lines = lines[:2]

    rgb_acc = tuple(int(accent_hex.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    for idx, ln in enumerate(lines):
        y = 145 + idx * 96
        draw.text(
            (540, y),
            ln,
            font=font,
            fill=rgb_acc if idx == 1 else (255, 255, 255),
            anchor="mm",
            stroke_width=10,
            stroke_fill=(18, 18, 22),
        )
    im.save(out_cover, quality=93)


def build_qa_sheet(sample_frames: list[tuple[float, bytes]], out_sheet: pathlib.Path) -> None:
    if not sample_frames:
        return
    cols = 4 if len(sample_frames) >= 12 else 3
    rows = (len(sample_frames) + cols - 1) // cols
    tw, th = 324, 576
    sheet = Image.new("RGB", (cols * tw, rows * th), (10, 14, 24))
    font = _load_bold_font(22)

    for idx, (ts, jpg) in enumerate(sample_frames):
        thumb = Image.open(io.BytesIO(jpg)).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        d = ImageDraw.Draw(thumb)
        d.rectangle([(8, 8), (110, 38)], fill=(12, 18, 32))
        d.text((59, 23), f"t={ts:.1f}s", font=font, fill=(255, 212, 0), anchor="mm")
        r, c = divmod(idx, cols)
        sheet.paste(thumb, (c * tw, r * th))
    sheet.save(out_sheet, quality=90)


def _has_nvenc() -> bool:
    try:
        out = subprocess.check_output(["ffmpeg", "-hide_banner", "-encoders"], stderr=subprocess.DEVNULL, text=True)
        return "h264_nvenc" in out
    except Exception:
        return False


def _chrome_launch_args() -> tuple[list[str], str]:
    """Auto-tunes WebGL2 flags: full RTX hardware D3D11/Metal on Windows/macOS, SwiftShader on headless Linux."""
    args = [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--no-sandbox",
        "--disable-dev-shm-usage",
    ]
    if os.name == "nt":
        # Windows RTX 3070 Ti / discrete GPU hardware WebGL2 acceleration!
        args.extend(["--use-gl=angle", "--use-angle=d3d11", "--enable-gpu"])
        return args, ""
    if sys_is_headless_linux():
        args.extend(["--use-gl=angle", "--use-angle=swiftshader"])
        return args, "&fastgl=1"
    # macOS Metal GPU
    args.extend(["--use-angle=metal", "--enable-gpu"])
    return args, ""


def render_stills_only(
    project_root: pathlib.Path,
    job_json_path: pathlib.Path,
    out_dir: pathlib.Path,
    hook_title: str,
    accent_hex: str = "#ffd400",
    count: int = 12,
    quality: str = "standard",
) -> dict[str, pathlib.Path]:
    """Instant 4-second storyboard QA: renders `count` keyframe stills + cover.jpg without encoding full video."""
    from playwright.sync_api import sync_playwright

    preset = QUALITY_PRESETS.get(quality, QUALITY_PRESETS["standard"])
    w, h = preset["w"], preset["h"]
    out_dir.mkdir(parents=True, exist_ok=True)
    rel_job = "/" + job_json_path.resolve().relative_to(project_root.resolve()).as_posix()
    srv, port = start_local_asset_server(project_root)
    chrome_bin = find_chrome_executable()
    chrome_args, fast_flag = _chrome_launch_args()

    cover_jpg = out_dir / "cover.jpg"
    qa_jpg = out_dir / "qa_sheet.jpg"
    samples: list[tuple[float, bytes]] = []
    hero_cover_bytes: bytes | None = None

    try:
        with sync_playwright() as p:
            kw: dict[str, Any] = {"headless": True, "args": chrome_args}
            if chrome_bin:
                kw["executable_path"] = chrome_bin
            browser = p.chromium.launch(**kw)
            page = browser.new_page(viewport={"width": w, "height": h})
            page.on("pageerror", lambda err: print(f"[WebGL pageerror] {err}"))
            url = f"http://127.0.0.1:{port}/engine/index.html?w={w}&h={h}&job={rel_job}{fast_flag}"
            page.goto(url, wait_until="networkidle", timeout=60000)
            page.wait_for_function("window.ready === true", timeout=60000)

            dur = float(page.evaluate("window.DUR"))
            times = [round(i * max(0.1, dur - 0.1) / max(1, count - 1), 3) for i in range(count)]
            urls: list[str] = page.evaluate("(ts) => ts.map(t => window.frame(t))", times)
            for ts, du in zip(times, urls):
                samples.append((ts, base64.b64decode(du.split(",", 1)[1])))
            cover_du: str = page.evaluate("(t) => window.frame(t, true)", min(dur * 0.5, 1.2))
            hero_cover_bytes = base64.b64decode(cover_du.split(",", 1)[1])
            browser.close()
    finally:
        srv.shutdown()

    if hero_cover_bytes:
        build_cover_image(hero_cover_bytes, hook_title, accent_hex, cover_jpg)
    build_qa_sheet(samples, qa_jpg)
    print(f"  [stills] Generated {count}-panel QA sheet -> {qa_jpg}")
    return {"cover": cover_jpg, "qa_sheet": qa_jpg}


def render_short_video(
    project_root: pathlib.Path,
    job_json_path: pathlib.Path,
    master_audio_path: pathlib.Path,
    out_dir: pathlib.Path,
    hook_title: str,
    accent_hex: str = "#ffd400",
    quality: str = "standard",
) -> dict[str, pathlib.Path]:
    from playwright.sync_api import sync_playwright

    preset = QUALITY_PRESETS.get(quality, QUALITY_PRESETS["standard"])
    w, h, fps = preset["w"], preset["h"], preset["fps"]
    out_dir.mkdir(parents=True, exist_ok=True)

    rel_job = "/" + job_json_path.resolve().relative_to(project_root.resolve()).as_posix()
    srv, port = start_local_asset_server(project_root)
    chrome_bin = find_chrome_executable()
    chrome_args, fast_flag = _chrome_launch_args()

    raw_video = out_dir / "_video_silent.mp4"
    final_mp4 = out_dir / "final_short.mp4"
    cover_jpg = out_dir / "cover.jpg"
    qa_jpg = out_dir / "qa_sheet.jpg"

    t0 = time.monotonic()
    qa_samples: list[tuple[float, bytes]] = []
    hero_cover_bytes: bytes | None = None

    try:
        with sync_playwright() as p:
            launch_kwargs: dict[str, Any] = {"headless": True, "args": chrome_args}
            if chrome_bin:
                launch_kwargs["executable_path"] = chrome_bin
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": w, "height": h})
            page.on("pageerror", lambda err: print(f"[WebGL pageerror] {err}"))

            vid_flag = f"{fast_flag}&fastvid=1" if fast_flag else ""
            url = f"http://127.0.0.1:{port}/engine/index.html?w={w}&h={h}&job={rel_job}{vid_flag}"
            page.goto(url, wait_until="networkidle", timeout=60000)
            page.wait_for_function("window.ready === true", timeout=60000)

            dur = float(page.evaluate("window.DUR"))
            total_frames = max(1, int(round(dur * fps)))
            qa_indices = {int(round(i * (total_frames - 1) / 11)) for i in range(12)}

            use_nvenc = os.name == "nt" and _has_nvenc()
            vcodec_args = (
                ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "20"]
                if use_nvenc
                else ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18"]
            )
            ff_cmd = [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "image2pipe",
                "-framerate",
                str(fps),
                "-c:v",
                "mjpeg",
                "-i",
                "-",
                *vcodec_args,
                "-pix_fmt",
                "yuv420p",
                str(raw_video),
            ]
            ff_proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)
            assert ff_proc.stdin is not None

            batch_size = 8
            for start_f in range(0, total_frames, batch_size):
                end_f = min(total_frames, start_f + batch_size)
                times = [round(f / fps, 4) for f in range(start_f, end_f)]
                data_urls: list[str] = page.evaluate(
                    "(ts) => ts.map(t => window.frame(t))",
                    times,
                )
                for offset, durl in enumerate(data_urls):
                    f_idx = start_f + offset
                    jpg_bytes = base64.b64decode(durl.split(",", 1)[1])
                    ff_proc.stdin.write(jpg_bytes)
                    if f_idx in qa_indices:
                        qa_samples.append((f_idx / fps, jpg_bytes))
                if start_f % (batch_size * 8) == 0 or end_f == total_frames:
                    elapsed = time.monotonic() - t0
                    print(f"  [render] {end_f}/{total_frames} frames ({elapsed:.1f}s)", flush=True)

            cover_durl: str = page.evaluate("(t) => window.frame(t, true)", min(dur * 0.5, 1.2))
            hero_cover_bytes = base64.b64decode(cover_durl.split(",", 1)[1])

            ff_proc.stdin.close()
            ret = ff_proc.wait()
            if ret != 0:
                raise RuntimeError(f"FFmpeg video encode failed with exit code {ret}")
            browser.close()
    finally:
        srv.shutdown()

    # Mux rendered H.264 video + -14 LUFS master audio into final delivery MP4
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(raw_video),
            "-i",
            str(master_audio_path),
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(final_mp4),
        ],
        check=True,
    )
    raw_video.unlink(missing_ok=True)

    if hero_cover_bytes is None and qa_samples:
        hero_cover_bytes = qa_samples[0][1]
    if hero_cover_bytes:
        build_cover_image(hero_cover_bytes, hook_title, accent_hex, cover_jpg)
    build_qa_sheet(qa_samples, qa_jpg)

    total_elapsed = time.monotonic() - t0
    print(f"  [done] Rendered {final_mp4} in {total_elapsed:.1f}s")
    return {"video": final_mp4, "cover": cover_jpg, "qa_sheet": qa_jpg}


def sys_is_headless_linux() -> bool:
    return os.uname().sysname.lower() == "linux" and not os.environ.get("DISPLAY")
