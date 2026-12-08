#!/usr/bin/env python3
"""
Project Cherry — Ethereal Micro-Stardust Portrait Pipeline
==========================================================
Generates ~16,000 ultra-fine, smooth blue-noise stardust points from
`assets/reference_portrait.jpg` so Sania's portrait renders with velvety,
luminous clarity (no coarse halftone grid and no clunky polka-dots),
accented by ~26 delicate golden sparkle stars along her hair & earring.
"""

from __future__ import annotations

import argparse
import json
import math
import os
from dataclasses import dataclass
from typing import List, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw


@dataclass
class StarPoint:
    id: int
    x: float
    y: float
    z: float
    size: float
    brightness: float
    color_temp: float  # 0.0 = cool starlight, 0.5 = warm ivory, 1.0 = golden amber
    layer: str         # 'anchor' | 'facial' | 'silhouette'
    reveal_time: float
    twinkle_phase: float
    twinkle_speed: float


def detect_portrait_geometry(img_bgr: np.ndarray):
    h, w = img_bgr.shape[:2]
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    fc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    ec = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye.xml")
    faces = fc.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=4, minSize=(60, 60))

    best_face = None
    if len(faces) > 0:
        best_score = -1.0
        for (fx, fy, fw, fh) in faces:
            cx, cy = fx + fw * 0.5, fy + fh * 0.5
            bias = 1.0 - 0.45 * abs(cx / w - 0.52) - 0.35 * abs(cy / h - 0.34)
            score = fw * fh * max(0.2, bias)
            if score > best_score:
                best_score = score
                best_face = (int(fx), int(fy), int(fw), int(fh))
    if best_face is None:
        best_face = (int(w * 0.28), int(h * 0.14), int(w * 0.44), int(h * 0.44))

    fx, fy, fw, fh = best_face
    face_roi = gray[fy : fy + fh, fx : fx + fw]
    eyes = ec.detectMultiScale(face_roi, scaleFactor=1.05, minNeighbors=3, minSize=(18, 18))
    eye_boxes = []
    for (ex, ey, ew, eh) in eyes:
        if ey + eh * 0.5 < fh * 0.58:
            eye_boxes.append((fx + int(ex), fy + int(ey), int(ew), int(eh)))
    eye_boxes.sort(key=lambda b: b[0])
    return best_face, eye_boxes


def blue_noise_sample(
    prob_map: np.ndarray,
    target_count: int,
    min_dist: float,
    rng: np.random.Generator,
    candidate_multiplier: int = 12,
) -> np.ndarray:
    h, w = prob_map.shape
    flat = prob_map.ravel().astype(np.float64)
    total = flat.sum()
    if total <= 1e-12:
        return np.empty((0, 2), dtype=np.float64)
    flat /= total

    num_candidates = max(target_count * candidate_multiplier, 30000)
    indices = rng.choice(flat.size, size=num_candidates, replace=True, p=flat)
    ys, xs = np.divmod(indices, w)
    candidates = np.column_stack([
        xs + rng.uniform(-0.48, 0.48, size=num_candidates),
        ys + rng.uniform(-0.48, 0.48, size=num_candidates),
    ])

    cell = max(0.6, min_dist / math.sqrt(2))
    grid: dict[Tuple[int, int], List[np.ndarray]] = {}
    accepted: List[np.ndarray] = []
    md2 = min_dist * min_dist

    for pt in candidates:
        if len(accepted) >= target_count:
            break
        gx = int(pt[0] // cell)
        gy = int(pt[1] // cell)
        ok = True
        for nx in range(gx - 2, gx + 3):
            for ny in range(gy - 2, gy + 3):
                bucket = grid.get((nx, ny))
                if not bucket:
                    continue
                for prev in bucket:
                    dx = pt[0] - prev[0]
                    dy = pt[1] - prev[1]
                    if dx * dx + dy * dy < md2:
                        ok = False
                        break
                if not ok:
                    break
            if not ok:
                break
        if ok:
            accepted.append(pt)
            grid.setdefault((gx, gy), []).append(pt)

    if not accepted:
        return np.empty((0, 2), dtype=np.float64)
    return np.array(accepted, dtype=np.float64)


def run_pipeline(input_path: str, output_json: str, preview_png: str, seed: int = 20270116):
    rng = np.random.default_rng(seed)
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Reference image not found: {input_path}")

    img_bgr = cv2.imread(input_path)
    if img_bgr is None:
        raise RuntimeError(f"Failed to load image: {input_path}")

    # Upscale 2x with Lanczos4 so micro-stardust sampling has silky sub-pixel detail
    up_bgr = cv2.resize(img_bgr, (0, 0), fx=2.0, fy=2.0, interpolation=cv2.INTER_LANCZOS4)
    h, w = up_bgr.shape[:2]
    face_box, eye_boxes = detect_portrait_geometry(up_bgr)
    fx, fy, fw, fh = face_box
    fcx, fcy = fx + fw * 0.5, fy + fh * 0.5

    gray = cv2.cvtColor(up_bgr, cv2.COLOR_BGR2GRAY)
    # Bilateral smooth eliminates noise speckles while keeping eye/lip/brow edges razor-sharp
    clean = cv2.bilateralFilter(gray, d=9, sigmaColor=28, sigmaSpace=28).astype(np.float64) / 255.0
    soft = cv2.GaussianBlur(clean, (15, 15), 3.0)
    sharp = np.clip(clean + 0.85 * (clean - soft), 0.0, 1.0)

    gx = cv2.Scharr(sharp, cv2.CV_64F, 1, 0)
    gy = cv2.Scharr(sharp, cv2.CV_64F, 0, 1)
    edge_mag = np.sqrt(gx * gx + gy * gy)
    edge_mag /= (edge_mag.max() + 1e-8)

    blur_bg = cv2.GaussianBlur(clean, (41, 41), 0)
    tophat = np.clip(clean - blur_bg, 0.0, 1.0)
    tophat /= (tophat.max() + 1e-8)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)

    # Organic portrait silhouette (head, hair waves & upper shoulders), feathered smoothly
    outer_dx = (xx - fcx) / (fw * 1.34)
    outer_dy = (yy - (fcy + fh * 0.34)) / (fh * 1.54)
    portrait_mask = np.clip(1.0 - (outer_dx * outer_dx * 0.88 + outer_dy * outer_dy * 0.70), 0.0, 1.0)
    portrait_mask = np.power(portrait_mask, 0.58)

    # Exclude foreground telescope/cat corner & top-left shooting star
    occ_x = np.clip((xx - w * 0.25) / (w * 0.12), 0.0, 1.0)
    occ_y = np.clip((h * 0.54 - yy) / (h * 0.14), 0.0, 1.0)
    portrait_mask *= np.maximum(occ_x, occ_y)
    comet_x = np.clip((xx - w * 0.28) / (w * 0.08), 0.0, 1.0)
    comet_y = np.clip((yy - h * 0.36) / (h * 0.08), 0.0, 1.0)
    portrait_mask *= np.maximum(comet_x, comet_y)

    margin_x = np.minimum(np.clip(xx / (w * 0.04), 0, 1), np.clip((w - xx) / (w * 0.04), 0, 1))
    margin_y = np.minimum(np.clip(yy / (h * 0.03), 0, 1), np.clip((h - yy) / (h * 0.05), 0, 1))
    portrait_mask *= margin_x * margin_y

    # Inner face & neck mask
    face_dx = (xx - fcx) / (fw * 0.50)
    face_dy = (yy - (fcy + fh * 0.15)) / (fh * 0.72)
    face_mask = np.clip(1.0 - (face_dx * face_dx + face_dy * face_dy), 0.0, 1.0)
    face_mask = np.power(face_mask, 0.45)

    # Smooth luminance curve: keeps dark pupils/brows/lashes dark while glowing gently on skin
    toned_lum = np.power(np.clip((sharp - 0.19) / 0.81, 0.0, 1.0), 1.65)

    feature_boost = np.ones_like(clean)
    for (ex, ey, ew, eh) in eye_boxes[:2]:
        ecx, ecy = ex + ew * 0.5, ey + eh * 0.5
        r2 = ((xx - ecx) / (ew * 0.60)) ** 2 + ((yy - ecy) / (eh * 0.55)) ** 2
        feature_boost += 0.95 * np.exp(-r2 * 1.5)

    # 1. Silky high-density facial micro-stardust (~15,500 fine blue-noise stars)
    facial_density = face_mask * feature_boost * (0.88 * toned_lum + 0.12 * edge_mag)
    facial_pts = blue_noise_sample(facial_density, target_count=15500, min_dist=1.55, rng=rng, candidate_multiplier=10)

    # 2. Flowing hair waves & starry shimmer (~4,200 delicate hair-strand stars)
    hair_mask = np.clip(portrait_mask - face_mask * 0.88, 0.0, 1.0)
    hair_density = hair_mask * (0.40 * toned_lum + 0.38 * edge_mag + 0.45 * tophat)
    hair_pts = blue_noise_sample(hair_density, target_count=4200, min_dist=3.35, rng=rng, candidate_multiplier=12)

    # 3. Selective 46 delicate golden 4-point accent stars along hair crown & shoulders
    anchor_density = hair_mask * np.power(tophat, 1.55)
    anchor_pts = blue_noise_sample(anchor_density, target_count=46, min_dist=48.0, rng=rng, candidate_multiplier=30)

    cx = fcx
    cy = fy + fh * 0.64
    scale = max(w, h) * 0.50

    stars: List[StarPoint] = []

    def push_points(pts_arr: np.ndarray, layer: str):
        for px, py in pts_arr:
            nx = (px - cx) / scale
            ny = -(py - cy) / scale
            nz = -0.14 * (nx * nx + ny * ny) + rng.uniform(-0.008, 0.008)

            ix = int(np.clip(px, 0, w - 1))
            iy = int(np.clip(py, 0, h - 1))
            lum = float(sharp[iy, ix])
            b, g, r = up_bgr[iy, ix]
            warmth = float(np.clip((int(r) - int(b)) / 120.0 + 0.50, 0.18, 1.0))

            if layer == "facial":
                lum_c = math.pow(max(0.0, (lum - 0.16) / 0.84), 1.50)
                if lum_c < 0.035:
                    continue
                br = 0.08 + 0.86 * lum_c
                sz = 0.24 + 0.24 * lum_c
                dist_c = math.hypot(nx, ny - 0.16)
                rt = 0.28 + 0.38 * min(1.0, dist_c * 1.4)
            elif layer == "silhouette":
                lum_c = math.pow(max(0.0, (lum - 0.08) / 0.92), 1.20)
                br = 0.16 + 0.72 * lum_c
                sz = 0.24 + 0.34 * lum_c
                rt = 0.16 + 0.36 * float(np.clip((0.6 - ny) * 0.7 + rng.uniform(0, 0.2), 0, 1))
                warmth = max(warmth, 0.72)
            else:
                br = rng.uniform(0.86, 1.0)
                sz = rng.uniform(0.75, 1.05)
                rt = rng.uniform(0.05, 0.24)
                warmth = 0.94

            stars.append(
                StarPoint(
                    id=len(stars),
                    x=round(float(nx), 4),
                    y=round(float(ny), 4),
                    z=round(float(nz), 4),
                    size=round(float(sz), 3),
                    brightness=round(float(br), 3),
                    color_temp=round(float(warmth), 3),
                    layer=layer,
                    reveal_time=round(float(np.clip(rt, 0.04, 0.88)), 3),
                    twinkle_phase=round(float(rng.uniform(0, math.tau)), 3),
                    twinkle_speed=round(float(rng.uniform(0.8, 2.0)), 3),
                )
            )

    push_points(anchor_pts, "anchor")
    push_points(hair_pts, "silhouette")
    push_points(facial_pts, "facial")

    os.makedirs(os.path.dirname(output_json), exist_ok=True)
    payload = {
        "version": 7,
        "source": os.path.basename(input_path),
        "starCount": len(stars),
        "connectionCount": 0,
        "stars": [
            {
                "id": s.id,
                "x": s.x,
                "y": s.y,
                "z": s.z,
                "size": s.size,
                "brightness": s.brightness,
                "colorTemp": s.color_temp,
                "layer": s.layer,
                "revealTime": s.reveal_time,
                "twinklePhase": s.twinkle_phase,
                "twinkleSpeed": s.twinkle_speed,
            }
            for s in stars
        ],
        "connections": [],
    }

    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(payload, f)

    render_preview(stars, preview_png)
    print(f"[ConstellationPipeline] Generated {len(stars)} velvety stardust points -> {output_json}")


def render_preview(stars: List[StarPoint], out_path: str):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    size = 900
    img = Image.new("RGB", (size, size), (4, 9, 26))
    draw = ImageDraw.Draw(img, "RGBA")

    def to_px(x: float, y: float) -> Tuple[float, float]:
        return size * 0.5 + x * (size * 0.42), size * 0.5 - y * (size * 0.42)

    for s in stars:
        px, py = to_px(s.x, s.y)
        r = max(0.6, s.size * 2.1)
        glow_r = r * 2.2
        col_r = int(218 + 37 * s.color_temp)
        col_g = int(204 + 24 * s.color_temp)
        col_b = int(255 - 82 * s.color_temp)
        draw.ellipse(
            [px - glow_r, py - glow_r, px + glow_r, py + glow_r],
            fill=(col_r, col_g, col_b, int(44 * s.brightness)),
        )
        draw.ellipse(
            [px - r, py - r, px + r, py + r],
            fill=(255, 248, 236, int(235 * s.brightness)),
        )

    img.save(out_path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate velvety micro-stardust portrait JSON.")
    parser.add_argument("--input", default="assets/reference_portrait.jpg", help="Path to local portrait photo")
    parser.add_argument("--output", default="src/assets/constellationPortrait.json", help="Output JSON path")
    parser.add_argument("--preview", default="assets/constellation_preview.png", help="Output preview PNG path")
    args = parser.parse_args()
    run_pipeline(args.input, args.output, args.preview)
