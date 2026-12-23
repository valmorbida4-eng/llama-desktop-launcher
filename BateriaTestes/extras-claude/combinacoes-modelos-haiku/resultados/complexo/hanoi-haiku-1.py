from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    if n_discos < 0:
        raise ValueError("n_discos não pode ser negativo")
    if n_discos == 0:
        return []
    if n_torres < 2 or (n_torres == 2 and n_discos > 1):
        raise ValueError("Número insuficiente de torres")

    INF = float("inf")

    @lru_cache(maxsize=None)
    def F(n, k):
        # Número mínimo de movimentos (Frame-Stewart) para n discos com k torres
        if n == 0:
            return 0
        if k < 2:
            return INF
        if k == 2:
            return 1 if n == 1 else INF
        if n == 1:
            return 1
        return min(2 * F(t, k) + F(n - t, k - 1) for t in range(1, n))

    @lru_cache(maxsize=None)
    def melhor_t(n, k):
        return min(range(1, n), key=lambda t: 2 * F(t, k) + F(n - t, k - 1))

    movimentos = []

    def gerar(n, torres, origem, destino):
        if n == 0:
            return
        if n == 1:
            movimentos.append((origem, destino))
            return
        t = melhor_t(n, len(torres))
        auxiliar = next(p for p in torres if p not in (origem, destino))
        gerar(t, torres, origem, auxiliar)
        gerar(n - t, [p for p in torres if p != auxiliar], origem, destino)
        gerar(t, torres, auxiliar, destino)

    gerar(n_discos, list(range(n_torres)), 0, n_torres - 1)
    return movimentos