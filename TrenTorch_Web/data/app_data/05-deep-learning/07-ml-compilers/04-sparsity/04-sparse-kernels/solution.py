import numpy as np


def to_csr(dense):
    data, indices, indptr = [], [], [0]
    for row in dense:
        cols = np.nonzero(row)[0]
        data.extend(row[cols].tolist())
        indices.extend(cols.tolist())
        indptr.append(len(data))
    return data, indices, indptr


def to_dense(csr, ncols):
    data, indices, indptr = csr
    dense = np.zeros((len(indptr) - 1, ncols), dtype=np.asarray(data).dtype if data else float)
    for r in range(len(indptr) - 1):
        for k in range(indptr[r], indptr[r + 1]):
            dense[r, indices[k]] = data[k]
    return dense


def spmv(csr, x):
    data, indices, indptr = csr
    out = np.zeros(len(indptr) - 1, dtype=np.result_type(np.asarray(data).dtype if data else float, x.dtype))
    for r in range(len(indptr) - 1):
        total = 0
        for k in range(indptr[r], indptr[r + 1]):
            total += data[k] * x[indices[k]]
        out[r] = total
    return out


def nnz(csr):
    return len(csr[0])
