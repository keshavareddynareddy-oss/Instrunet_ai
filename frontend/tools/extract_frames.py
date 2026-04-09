import argparse
import os
from pathlib import Path

import cv2


def _safe_mkdir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def extract_evenly(video_path: Path, out_dir: Path, num_frames: int) -> list[Path]:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise SystemExit(f"Failed to open video: {video_path}")

    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    duration_s = (frame_count / fps) if fps else 0.0

    if frame_count <= 0:
        raise SystemExit("Could not determine frame count.")

    if num_frames <= 0:
        raise SystemExit("--num-frames must be > 0")

    _safe_mkdir(out_dir)

    indices: list[int] = []
    if num_frames == 1:
        indices = [frame_count // 2]
    else:
        for i in range(num_frames):
            t = i / (num_frames - 1)
            indices.append(int(round(t * (frame_count - 1))))

    written: list[Path] = []
    for i, frame_idx in enumerate(indices, start=1):
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ok, frame = cap.read()
        if not ok or frame is None:
            continue

        ts_s = (frame_idx / fps) if fps else 0.0
        out_path = out_dir / f"frame_{i:03d}_idx{frame_idx}_t{ts_s:0.2f}s.png"
        cv2.imwrite(str(out_path), frame)
        written.append(out_path)

    cap.release()

    print(f"video={video_path}")
    print(f"fps={fps:0.3f} frames={frame_count} duration_s={duration_s:0.2f}")
    print(f"out_dir={out_dir} written={len(written)}")
    for p in written:
        print(p)

    return written


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", required=True)
    parser.add_argument("--out", default=str(Path("_video_frames").resolve()))
    parser.add_argument("--num-frames", type=int, default=20)
    args = parser.parse_args()

    video_path = Path(args.video)
    out_dir = Path(args.out)

    extract_evenly(video_path=video_path, out_dir=out_dir, num_frames=args.num_frames)


if __name__ == "__main__":
    main()

