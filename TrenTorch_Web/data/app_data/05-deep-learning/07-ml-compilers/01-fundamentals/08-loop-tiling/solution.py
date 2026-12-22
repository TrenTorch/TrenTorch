def solve(n, m, tile_i, tile_j, order="ij"):
    visits = []
    if order == "ij":
        for i0 in range(0, n, tile_i):
            for j0 in range(0, m, tile_j):
                for i in range(i0, min(i0 + tile_i, n)):
                    for j in range(j0, min(j0 + tile_j, m)):
                        visits.append((i, j))
    else:
        for j0 in range(0, m, tile_j):
            for i0 in range(0, n, tile_i):
                for j in range(j0, min(j0 + tile_j, m)):
                    for i in range(i0, min(i0 + tile_i, n)):
                        visits.append((i, j))
    return visits


def tile_count(n, m, tile_i, tile_j):
    return ((n + tile_i - 1) // tile_i) * ((m + tile_j - 1) // tile_j)


def row_changes(visits):
    return sum(1 for a, b in zip(visits, visits[1:]) if a[0] != b[0])
