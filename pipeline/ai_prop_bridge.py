#!/usr/bin/env python3
"""
Low-Cost AI 3D Prop & CC0 Poly Haven GLB Asset Bridge (A+B Pipeline).
Lets any story pull real textured .glb hero props in 1 command:
  1. Poly Haven CC0 1K GLTF/GLB (FREE):
     python3 pipeline/ai_prop_bridge.py --polyhaven wooden_crate_01 --out assets/glb/custom/crate.glb
  2. Tripo3D AI Text-to-3D (~$0.15/prop, requires TRIPO_API_KEY):
     python3 pipeline/ai_prop_bridge.py --tripo "medieval wooden cart with 82 arrow holes, stylized cartoon PBR" --out assets/glb/custom/hwacha.glb
  3. Meshy AI Text-to-3D (~$0.20/prop, requires MESHY_API_KEY):
     python3 pipeline/ai_prop_bridge.py --meshy "antique brass telescope, stylized cartoon PBR" --out assets/glb/custom/telescope.glb
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import sys
import time
import urllib.request
from typing import Any


def _http_json(url: str, method: str = "GET", headers: dict[str, str] | None = None, body: dict[str, Any] | None = None) -> dict[str, Any]:
    hdrs = {"User-Agent": "mc-story-xmax/2.0"}
    if headers:
        hdrs.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        hdrs["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _download(url: str, dst: pathlib.Path) -> pathlib.Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "mc-story-xmax/2.0"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        dst.write_bytes(resp.read())
    print(f"[asset_bridge] Saved {dst} ({dst.stat().st_size / 1024:.1f} KB)")
    return dst


def fetch_polyhaven_glb(asset_id: str, out_path: pathlib.Path) -> pathlib.Path:
    files = _http_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf = files.get("gltf") or {}
    res_block = gltf.get("1k") or gltf.get("2k") or next(iter(gltf.values()), {})
    glb_info = (res_block.get("glb") if isinstance(res_block, dict) else None) or {}
    url = glb_info.get("url")
    if not url:
        # Some Poly Haven models package gltf+bin+textures; try direct glb endpoint
        raise RuntimeError(f"Poly Haven asset '{asset_id}' does not have a single-file 1k GLB export.")
    return _download(url, out_path)


def generate_tripo_glb(prompt: str, out_path: pathlib.Path) -> pathlib.Path:
    api_key = os.environ.get("TRIPO_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Missing TRIPO_API_KEY env var. Get a low-cost key at https://platform.tripo3d.ai/")
    hdr = {"Authorization": f"Bearer {api_key}"}
    res = _http_json(
        "https://api.tripo3d.ai/v2/openapi/task",
        method="POST",
        headers=hdr,
        body={"type": "text_to_model", "prompt": prompt, "model_version": "v2.5-20250123"},
    )
    task_id = res["data"]["task_id"]
    print(f"[tripo] Submitted task {task_id} for prompt: {prompt!r}")
    for _ in range(90):
        time.sleep(3)
        st = _http_json(f"https://api.tripo3d.ai/v2/openapi/task/{task_id}", headers=hdr)["data"]
        status = st.get("status")
        if status == "success":
            glb_url = (st.get("output") or {}).get("pbr_model") or (st.get("output") or {}).get("model")
            if not glb_url:
                raise RuntimeError(f"Tripo task succeeded but no model URL found: {st}")
            return _download(glb_url, out_path)
        if status in ("failed", "cancelled", "unknown"):
            raise RuntimeError(f"Tripo task failed: {st}")
    raise TimeoutError("Tripo3D generation timed out after 270s.")


def generate_meshy_glb(prompt: str, out_path: pathlib.Path) -> pathlib.Path:
    api_key = os.environ.get("MESHY_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Missing MESHY_API_KEY env var. Get a low-cost key at https://www.meshy.ai/api")
    hdr = {"Authorization": f"Bearer {api_key}"}
    res = _http_json(
        "https://api.meshy.ai/openapi/v2/text-to-3d",
        method="POST",
        headers=hdr,
        body={"mode": "preview", "prompt": prompt, "art_style": "sculpture", "should_remesh": True},
    )
    task_id = res["result"]
    print(f"[meshy] Submitted task {task_id}")
    for _ in range(90):
        time.sleep(4)
        st = _http_json(f"https://api.meshy.ai/openapi/v2/text-to-3d/{task_id}", headers=hdr)
        if st.get("status") == "SUCCEEDED":
            return _download(st["model_urls"]["glb"], out_path)
        if st.get("status") in ("FAILED", "EXPIRED"):
            raise RuntimeError(f"Meshy task failed: {st}")
    raise TimeoutError("Meshy generation timed out.")


def main() -> int:
    p = argparse.ArgumentParser(description="Fetch CC0 Poly Haven or AI-generated 3D GLB hero props")
    p.add_argument("--polyhaven", help="Poly Haven CC0 model slug")
    p.add_argument("--tripo", help="Text prompt for Tripo3D AI GLB generation")
    p.add_argument("--meshy", help="Text prompt for Meshy AI GLB generation")
    p.add_argument("--out", required=True, help="Output .glb path")
    args = p.parse_args()
    out_p = pathlib.Path(args.out)

    if args.polyhaven:
        fetch_polyhaven_glb(args.polyhaven, out_p)
    elif args.tripo:
        generate_tripo_glb(args.tripo, out_p)
    elif args.meshy:
        generate_meshy_glb(args.meshy, out_p)
    else:
        p.error("Provide one of --polyhaven, --tripo, or --meshy")
    return 0


if __name__ == "__main__":
    sys.exit(main())
