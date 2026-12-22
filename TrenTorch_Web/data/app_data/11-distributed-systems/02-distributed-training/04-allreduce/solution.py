def solve(vectors):
    n = len(vectors)
    length = len(vectors[0])
    if length % n:
        raise ValueError("the vector length must be a multiple of the number of workers")
    k = length // n
    chunks = [[list(v[c * k:(c + 1) * k]) for c in range(n)] for v in vectors]
    log = []

    for phase in ("reduce-scatter", "all-gather"):
        for step in range(n - 1):
            messages = []
            for r in range(n):
                c = (r - step) % n if phase == "reduce-scatter" else (r + 1 - step) % n
                dst = (r + 1) % n
                messages.append((r, dst, c, list(chunks[r][c])))
                log.append((phase, step, r, dst, c))
            for _, dst, c, data in messages:
                if phase == "reduce-scatter":
                    chunks[dst][c] = [a + b for a, b in zip(chunks[dst][c], data)]
                else:
                    chunks[dst][c] = data

    result = [[x for chunk in worker for x in chunk] for worker in chunks]
    return result, log
