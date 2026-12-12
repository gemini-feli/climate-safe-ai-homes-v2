"""Measure actual image API accuracy/latency on user-labelled photographs.

Usage:
  python benchmark_vision.py test_photos/labels.json

Sample labels.json:
  [{"file":"collapse.jpg","expected":"structural"},
   {"file":"slide.jpg","expected":"landslide_debris"}]

Tests actual local Ollama via FastAPI (not mocked). Do NOT claim a benchmark
measures unseen image accuracy unless the images are genuinely held out.
"""
import json
from pathlib import Path
import statistics
import sys
import time
import requests

URL = 'http://127.0.0.1:8000/api/analyze-image'


def main():
    if len(sys.argv) != 2:
        print('Usage: python benchmark_vision.py test_photos/labels.json')
        raise SystemExit(2)
    manifest = Path(sys.argv[1]).resolve()
    rows = json.loads(manifest.read_text(encoding='utf-8'))
    if not isinstance(rows, list) or not rows:
        raise ValueError('The manifest must be a non-empty JSON list.')

    correct = 0
    successful = 0
    times = []
    for row in rows:
        image = (manifest.parent / row['file']).resolve()
        # Use explicit extension/mime based on filename; validation is also on server.
        import mimetypes
        mime = mimetypes.guess_type(str(image))[0] or 'application/octet-stream'
        start = time.perf_counter()
        try:
            with image.open('rb') as fh:
                response = requests.post(URL,
                    files={'image': (image.name, fh, mime)},
                    data={'question':'Describe the visible hazards and suggest immediate safety steps.'},
                    timeout=360)
            duration = time.perf_counter() - start
            times.append(duration)
            payload = response.json()
            predicted = payload.get('hazard_type', 'no_category') if response.ok else f'HTTP_{response.status_code}'
            successful += int(response.ok)
        except (OSError, ValueError, requests.RequestException) as exc:
            duration = time.perf_counter() - start
            times.append(duration)
            predicted = f'ERROR: {str(exc)[:75]}'
        expected = row['expected']
        correct += int(predicted == expected)
        print(f"{image.name}: expected={expected}; received={predicted}; latency={duration:.1f}s")

    total = len(rows)
    print(f'\nCorrect hazard types: {correct}/{total} ({100*correct/total:.1f}%)')
    print(f'HTTP success: {successful}/{total}')
    print(f'Average latency: {statistics.mean(times):.1f}s')
    print(f'Slowest latency: {max(times):.1f}s')
    print('Warning: This checks coarse hazard labels only, not medical/structural safety advice or cause identification.')
    print('Five curated photos are not enough to establish 95% accuracy on unseen images.')


if __name__ == '__main__':
    main()
