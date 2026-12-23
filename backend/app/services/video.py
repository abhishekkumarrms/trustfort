"""FFmpeg work. Runs in the worker only, apart from the quick `probe` at upload."""

import json
import subprocess
from dataclasses import asdict, dataclass
from pathlib import Path

from ..core.config import get_settings

PROFILE_VERSION = "web-2"


class VideoError(ValueError):
    """Carries a message that is safe to show to an administrator."""


@dataclass(frozen=True)
class Probe:
    width: int
    height: int
    duration: float
    fps: float
    codec: str
    has_audio: bool

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class Profile:
    name: str
    short_side: int
    crf_h264: int
    maxrate: str
    bufsize: str
    crf_vp9: int


DESKTOP = Profile("desktop", 1080, 25, "4500k", "9000k", 35)
MOBILE = Profile("mobile", 720, 27, "2000k", "4000k", 37)
WEBM_MAX_SECONDS = 60  # VP9 is slow to encode; longer clips are served as MP4 only


def _run(args: list[str], timeout: int) -> str:
    try:
        done = subprocess.run(args, capture_output=True, text=True, timeout=timeout, check=False)
    except subprocess.TimeoutExpired as error:
        raise VideoError("Processing took too long. Try a shorter video.") from error
    except FileNotFoundError as error:
        raise VideoError("FFmpeg is not installed on the server.") from error
    if done.returncode:
        raise RuntimeError(done.stderr[-2000:] or "FFmpeg failed")
    return done.stdout


def probe(path: Path) -> Probe:
    try:
        raw = _run(
            [
                "ffprobe",
                "-v",
                "error",
                "-protocol_whitelist",
                "file",
                "-show_streams",
                "-show_format",
                "-of",
                "json",
                str(path),
            ],
            60,
        )
    except RuntimeError as error:
        raise VideoError("This video could not be read.") from error
    data = json.loads(raw)
    video = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    if not video or not video.get("width"):
        raise VideoError("This file has no video.")
    if not {"mov", "mp4", "matroska", "webm"} & set(data["format"].get("format_name", "").split(",")):
        raise VideoError("Use an MP4, MOV or WebM video.")
    duration = float(data["format"].get("duration") or video.get("duration") or 0)
    if duration <= 0:
        raise VideoError("This video has no length.")
    top, _, bottom = (video.get("avg_frame_rate") or "0/1").partition("/")
    fps = float(top) / float(bottom or 1) if float(bottom or 1) else 0
    width, height = int(video["width"]), int(video["height"])
    rotation = next((abs(int(s["rotation"])) for s in video.get("side_data_list", []) if "rotation" in s), 0)
    rotation = rotation or abs(int(video.get("tags", {}).get("rotate", 0)))
    if rotation in (90, 270):
        width, height = height, width
    audio = any(s.get("codec_type") == "audio" for s in data["streams"])
    return Probe(width, height, round(duration, 2), round(fps, 2), video.get("codec_name", ""), audio)


def output_size(info: Probe, short_side: int) -> tuple[int, int]:
    """Fits the short side, never enlarges, and keeps even dimensions."""
    scale = min(1, short_side / min(info.width, info.height))
    return max(2, round(info.width * scale / 2) * 2), max(2, round(info.height * scale / 2) * 2)


def profiles_for(info: Probe) -> list[Profile]:
    # a source no larger than the mobile size needs only one set
    return [MOBILE] if min(info.width, info.height) <= MOBILE.short_side else [DESKTOP, MOBILE]


def encode(source: Path, out_dir: Path, info: Probe) -> list[dict]:
    """Writes every version and returns [{path, profile, mime, width, height, size}]."""
    s = get_settings()
    base = ["ffmpeg", "-y", "-v", "error", "-nostdin", "-protocol_whitelist", "file", "-threads", str(s.ffmpeg_threads)]
    results: list[dict] = []

    def add(path: Path, profile: str, mime: str, size: tuple[int, int]) -> None:
        results.append(
            {
                "path": path,
                "profile": profile,
                "mime": mime,
                "width": size[0],
                "height": size[1],
                "size": path.stat().st_size,
            }
        )

    for p in profiles_for(info):
        size = output_size(info, p.short_side)
        rate = ["-r", "30"] if info.fps > 31 else []
        common = ["-i", str(source), "-map", "0:v:0", "-an", "-sn", "-dn", "-map_metadata", "-1", *rate]
        common += ["-vf", f"scale={size[0]}:{size[1]}:flags=lanczos,format=yuv420p", "-threads", str(s.ffmpeg_threads)]
        # WebM first: browsers take the first source they can play, and it is smaller
        if info.duration <= WEBM_MAX_SECONDS:
            webm = out_dir / f"{p.name}.webm"
            _run(
                [
                    *base,
                    *common,
                    "-c:v",
                    "libvpx-vp9",
                    "-b:v",
                    p.maxrate,
                    "-crf",
                    str(p.crf_vp9),
                    "-row-mt",
                    "1",
                    "-tile-columns",
                    "2",
                    "-deadline",
                    "good",
                    "-cpu-used",
                    "4",
                    "-g",
                    "60",
                    str(webm),
                ],
                s.ffmpeg_timeout_seconds,
            )
            add(webm, p.name, "video/webm", size)
        mp4 = out_dir / f"{p.name}.mp4"
        _run(
            [
                *base,
                *common,
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                str(p.crf_h264),
                "-maxrate",
                p.maxrate,
                "-bufsize",
                p.bufsize,
                "-profile:v",
                "high",
                "-g",
                "60",
                "-movflags",
                "+faststart",
                str(mp4),
            ],
            s.ffmpeg_timeout_seconds,
        )
        add(mp4, p.name, "video/mp4", size)

    size = output_size(info, 1080)
    poster = out_dir / "poster.jpg"
    _run(
        [
            *base,
            "-ss",
            f"{min(1.0, info.duration / 3):.2f}",
            "-i",
            str(source),
            "-frames:v",
            "1",
            "-vf",
            f"scale={size[0]}:{size[1]}",
            "-q:v",
            "3",
            str(poster),
        ],
        120,
    )
    add(poster, "poster", "image/jpeg", size)
    return results


def retime(source: Path, target: Path, speed: float) -> None:
    """A separate copy that really plays at `speed`. The source is left alone."""
    s = get_settings()
    _run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-nostdin",
            "-protocol_whitelist",
            "file",
            "-i",
            str(source),
            "-map",
            "0:v:0",
            "-an",
            "-vf",
            f"setpts=PTS/{speed},format=yuv420p",
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-threads",
            str(s.ffmpeg_threads),
            "-movflags",
            "+faststart",
            str(target),
        ],
        s.ffmpeg_timeout_seconds,
    )
