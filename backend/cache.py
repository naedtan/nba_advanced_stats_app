"""A small TTL cache with disk persistence, single-flight loading and
stale-while-revalidate.

* Fresh value: returned from memory.
* Stale value: returned immediately while one background thread refreshes it.
* No value (first run, or cache wiped): the caller waits for the load.
* Failed or empty loads are never stored, so one bad response from NBA.com
  can't stick until restart. If an old value exists it keeps being served.
"""
from __future__ import annotations

import logging
import pickle
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

log = logging.getLogger(__name__)


class EmptyResult(Exception):
    """Raised by a loader when the upstream answered but had no rows."""


@dataclass
class Entry:
    value: Any
    fetched_at: float


class TTLCache:
    def __init__(self, directory: Path | None):
        self.directory = directory
        if directory:
            directory.mkdir(parents=True, exist_ok=True)
        self._mem: dict[str, Entry] = {}
        self._locks: dict[str, threading.Lock] = {}
        self._refreshing: set[str] = set()
        self._guard = threading.Lock()

    # -- persistence -------------------------------------------------------
    def _path(self, key: str) -> Path | None:
        if not self.directory:
            return None
        safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in key)
        return self.directory / f"{safe}.pkl"

    def _read_disk(self, key: str) -> Entry | None:
        path = self._path(key)
        if not path or not path.exists():
            return None
        try:
            with path.open("rb") as f:
                return pickle.load(f)
        except Exception:  # corrupt or from an incompatible version
            log.warning("Ignoring unreadable cache file %s", path)
            return None

    def _write_disk(self, key: str, entry: Entry) -> None:
        path = self._path(key)
        if not path:
            return
        tmp = path.with_suffix(".tmp")
        with tmp.open("wb") as f:
            pickle.dump(entry, f)
        tmp.replace(path)

    # -- core --------------------------------------------------------------
    def _lock(self, key: str) -> threading.Lock:
        with self._guard:
            return self._locks.setdefault(key, threading.Lock())

    def peek(self, key: str) -> Entry | None:
        entry = self._mem.get(key)
        if entry is None:
            entry = self._read_disk(key)
            if entry is not None:
                self._mem[key] = entry
        return entry

    def _load(self, key: str, loader: Callable[[], Any]) -> Entry:
        value = loader()
        entry = Entry(value, time.time())
        self._mem[key] = entry
        try:
            self._write_disk(key, entry)
        except Exception:
            log.exception("Could not persist cache entry %s", key)
        return entry

    def _refresh_in_background(self, key: str, loader: Callable[[], Any]) -> None:
        with self._guard:
            if key in self._refreshing:
                return
            self._refreshing.add(key)

        def run():
            try:
                with self._lock(key):
                    self._load(key, loader)
                log.info("Refreshed %s", key)
            except Exception as exc:
                log.warning("Background refresh of %s failed, keeping old data: %s", key, exc)
            finally:
                with self._guard:
                    self._refreshing.discard(key)

        threading.Thread(target=run, name=f"refresh-{key}", daemon=True).start()

    def get(self, key: str, ttl: float, loader: Callable[[], Any]) -> Any:
        entry = self.peek(key)
        if entry is not None:
            if time.time() - entry.fetched_at >= ttl:
                self._refresh_in_background(key, loader)
            return entry.value
        with self._lock(key):
            entry = self._mem.get(key)  # another thread may have loaded it
            if entry is None:
                entry = self._load(key, loader)
        return entry.value

    def fetched_at(self, key: str) -> float | None:
        entry = self._mem.get(key)
        return entry.fetched_at if entry else None

    def clear(self) -> None:
        self._mem.clear()
        if self.directory:
            for p in self.directory.glob("*.pkl"):
                p.unlink(missing_ok=True)
