from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    if n_torres < 2:
        raise ValueError("n_torres deve ser >= 2")
    if n_discos < 0:
        raise ValueError("n_discos deve ser >= 0")

    INF = float("inf")

    @lru_cache(maxsize=None)
    def _count(n, k):
        if n == 0:
            return 0
        if n == 1:
            return 1 if k >= 2 else INF
        if k <= 2:
            return INF
        best = INF
        for m in range(0, n):
            v = 2 * _count(m, k) + _count(n - m, k - 1)
            if v < best:
                best = v
        return best

    @lru_cache(maxsize=None)
    def _best_m(n, k):
        best = INF
        best_m_value = None
        for m in range(0, n):
            v = 2 * _count(m, k) + _count(n - m, k - 1)
            if v < best:
                best = v
                best_m_value = m
        return best_m_value

    def _gen(n, k, s, t, torres):
        if n == 0:
            return []
        if n == 1:
            return [(s, t)]
        m = _best_m(n, k)
        if m is None:
            raise ValueError("Impossivel: k=%d torres, n=%d discos" % (k, n))
        aux = [x for x in torres if x != s and x != t]
        X = aux[len(aux) // 2]
        torres_sem_X = tuple(x for x in torres if x != X)
        seq = _gen(m, k, s, X, torres)
        seq += _gen(n - m, k - 1, s, t, torres_sem_X)
        seq += _gen(m, k, X, t, torres)
        return seq

    return _gen(n_discos, n_torres, 0, n_torres - 1, tuple(range(n_torres)))