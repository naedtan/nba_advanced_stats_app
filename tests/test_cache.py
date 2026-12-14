import time

import pytest

from backend.cache import EmptyResult, TTLCache


def test_fresh_value_is_not_refetched(tmp_path):
    c = TTLCache(tmp_path)
    calls = []
    loader = lambda: calls.append(1) or "v"
    assert c.get("k", 60, loader) == "v"
    assert c.get("k", 60, loader) == "v"
    assert len(calls) == 1


def test_failures_are_not_cached(tmp_path):
    c = TTLCache(tmp_path)

    def bad():
        raise EmptyResult("nothing")

    with pytest.raises(EmptyResult):
        c.get("k", 60, bad)
    assert c.get("k", 60, lambda: "ok") == "ok"


def test_stale_value_served_while_refreshing(tmp_path):
    c = TTLCache(tmp_path)
    c.get("k", 60, lambda: "old")
    c._mem["k"].fetched_at -= 120
    assert c.get("k", 60, lambda: "new") == "old"  # served instantly
    for _ in range(50):
        if c._mem["k"].value == "new":
            break
        time.sleep(0.02)
    assert c._mem["k"].value == "new"


def test_failed_refresh_keeps_old_value(tmp_path):
    c = TTLCache(tmp_path)
    c.get("k", 60, lambda: "old")
    c._mem["k"].fetched_at -= 120

    def bad():
        raise RuntimeError("NBA.com down")

    assert c.get("k", 60, bad) == "old"
    time.sleep(0.1)
    assert c._mem["k"].value == "old"


def test_survives_restart_via_disk(tmp_path):
    TTLCache(tmp_path).get("k", 60, lambda: {"a": 1})
    assert TTLCache(tmp_path).get("k", 60, lambda: pytest.fail("should read disk")) == {"a": 1}
