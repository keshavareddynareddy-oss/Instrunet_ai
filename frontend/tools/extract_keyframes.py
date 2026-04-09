import argparse
import os
from pathlib import Path

import cv2


def ensure_dir(p: Path) -> None:
    p.mkdir(parents=True, exist_ok=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True, help="Path to the demo mp4")
    ap.add_argument("--out", default=str(Path("_video_keyframes").resolve()))
    ap.add_argument("--every-sec", type=float, default=1.5, help="Sampling interval in seconds")
    ap.add_argument(
        "--scene-thresh",
        type=float,
        default=0.28,
        help="Scene change threshold (normalized mean abs diff). Lower => more keyframes.",
    )
    ap.add_argument("--max", type=int, default=220, help="Max frames to write")
    args = ap.parse_args()

    video = Path(args.video)
    out = Path(args.out)
    ensure_dir(out)

    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise SystemExit(f"Failed to open video: {video}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    if fps <= 0 or total <= 0:
        raise SystemExit("Could not read fps/frame count.")

    step = max(1, int(round(args.every_sec * fps)))

    prev_small = None
    written = 0
    idx = 0
    while True:
        if written >= args.max:
            break
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, frame = cap.read()
        if not ok or frame is None:
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        small = cv2.resize(gray, (160, 90), interpolation=cv2.INTER_AREA)

        score = 1.0
        if prev_small is not None:
            diff = cv2.absdiff(prev_small, small)
            score = float(diff.mean() / 255.0)

        if prev_small is None or score >= args.scene_thresh:
            t_s = idx / fps
            out_path = out / f"key_{written+1:04d}_idx{idx}_t{t_s:07.2f}s_score{score:0.3f}.png"
            cv2.imwrite(str(out_path), frame)
            written += 1

        prev_small = small
        idx += step
        if idx >= total:
            break

    cap.release()
    print(f"video={video}")
    print(f"fps={fps:0.3f} frames={total}")
    print(f"out_dir={out} written={written}")


if __name__ == "__main__":
    main()

