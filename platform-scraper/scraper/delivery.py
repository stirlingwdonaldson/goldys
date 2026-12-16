from __future__ import annotations

import json
import time
from pathlib import Path

from scrapling.fetchers import Fetcher

from .model import Capture


class BackendDelivery:
    def __init__(self, base_url: str, token: str, attempts: int = 4):
        if not token:
            raise ValueError("PLATFORM_SCRAPER_TOKEN is required to deliver captures")
        self._url = base_url.rstrip("/") + "/api/ingest/platform-figures"
        self._token = token
        self._attempts = attempts

    def send(self, capture: Capture) -> bool:
        body = json.dumps(capture.to_json(), separators=(",", ":")).encode()
        delay = 5
        for attempt in range(1, self._attempts + 1):
            try:
                response = Fetcher.post(
                    self._url,
                    data=body,
                    headers={"Content-Type": "application/json", "X-Webhook-Token": self._token},
                    timeout=120,
                    retries=1,
                    stealthy_headers=False,
                )
            except Exception as e:
                if attempt == self._attempts:
                    raise RuntimeError(f"Backend unreachable for capture {capture.capture_id}") from e
                time.sleep(delay)
                delay *= 3
                continue
            if response.status in (200, 202):
                return True
            if response.status == 422:
                return False
            if response.status in (400, 401, 403, 413) or attempt == self._attempts:
                raise RuntimeError(f"Backend refused capture {capture.capture_id}: HTTP {response.status}")
            time.sleep(delay)
            delay *= 3


class DirectoryDelivery:
    def __init__(self, directory: str):
        self._dir = Path(directory)
        self._dir.mkdir(parents=True, exist_ok=True)

    def send(self, capture: Capture) -> bool:
        name = f"{capture.source.lower()}-{capture.report}-{capture.capture_id}.json"
        (self._dir / name).write_text(json.dumps(capture.to_json(), indent=1))
        return not capture.error
