import argparse
import json
import sys
from pathlib import Path


def configure_stdout() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass


def main() -> int:
    configure_stdout()
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--model", default="base")
    parser.add_argument("--language", default=None)
    parser.add_argument("--output-json", default=None)
    args = parser.parse_args()

    try:
        from faster_whisper import WhisperModel
    except Exception as exc:
        print(
            "faster-whisper is not installed. Install Python 3.10+ and run `pip install faster-whisper`.",
            file=sys.stderr,
        )
        print(str(exc), file=sys.stderr)
        return 2

    try:
        model = WhisperModel(args.model, device="cpu", compute_type="int8")
        segments, info = model.transcribe(
            args.audio,
            language=args.language or None,
            vad_filter=True,
        )

        collected_segments = []
        collected_text = []

        for index, segment in enumerate(segments, start=1):
            text = (segment.text or "").strip()
            if text:
                collected_text.append(text)
            collected_segments.append(
                {
                    "id": index,
                    "start": getattr(segment, "start", None),
                    "end": getattr(segment, "end", None),
                    "text": text,
                }
            )

        payload = {
            "text": " ".join(collected_text).strip(),
            "language": getattr(info, "language", None),
            "duration": getattr(info, "duration", None),
            "segments": collected_segments,
        }
        json_output = json.dumps(payload, ensure_ascii=False)
        if args.output_json:
            Path(args.output_json).write_text(json_output, encoding="utf-8")
        print(json_output)
        return 0
    except Exception as exc:
        print(f"local-whisper transcription failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
