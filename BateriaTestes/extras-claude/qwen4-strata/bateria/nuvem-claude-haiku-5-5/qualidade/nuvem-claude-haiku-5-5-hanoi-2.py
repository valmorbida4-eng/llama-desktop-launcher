from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    if n_discos == 0:
        return []
    if n_torres < 3:
        raise ValueError("São necessárias pelo menos 3 torres para n_discos > 0")

    @lru_cache(maxsize=None)
    def fs(n, k):
        if n == 0:
            return 0
        if k == 3:
            return 2 ** n - 1
        if n == 1:
            return 1
        return min(2 * fs(i, k) + fs(n - i, k - 1) for i in range(1, n))

    movimentos = []

    def resolver(n, origem, destino, livres):
        if n == 0:
            return
        if n == 1:
            movimentos.append((origem, destino))
            return
        if len(livres) == 1:
            auxiliar = livres[0]
            resolver(n - 1, origem, auxiliar, [destino])
            movimentos.append((origem, destino))
            resolver(n - 1, auxiliar, destino, [origem])
            return
        k = len(livres) + 2
        i = min(range(1, n), key=lambda j: 2 * fs(j, k) + fs(n - j, k - 1))
        c = livres[0]
        resto = livres[1:]
        resolver(i, origem, c, [destino] + resto)
        resolver(n - i, origem, destino, resto)
        resolver(i, c, destino, [origem] + resto)

    resolver(n_discos, 0, n_torres - 1, list(range(1, n_torres - 1)))
    return movimentos