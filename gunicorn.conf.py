"""gunicorn reads this file by itself; the start options stay in the Procfile."""
import gc


def when_ready(server):
    """Keep the preloaded app shared between the workers.

    Runs once in the master: after --preload loaded the app, before the workers
    are forked. The first full garbage collection in a worker writes to every
    object it scans, so the worker stops sharing the app's memory and gets a copy
    of its own. On 26.12 that was four steps of ~50MB, one per worker. Frozen
    objects are skipped by the collector, so they stay shared."""
    gc.collect()
    gc.freeze()
