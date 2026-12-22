def solve(w0, lr, grad_fn, events):
    w = w0
    version = 0
    snapshots = {}
    staleness = []
    for action, worker in events:
        if action == "read":
            snapshots[worker] = (w, version)
        elif action == "push":
            if worker not in snapshots:
                raise ValueError(f"worker {worker!r} pushes without a read")
            old_w, old_version = snapshots.pop(worker)
            g = grad_fn(old_w)
            w = w - lr * g
            staleness.append(version - old_version)
            version += 1
        else:
            raise ValueError(f"unknown action {action!r}")
    return w, staleness
