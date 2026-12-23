from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    if n_discos < 0 or n_torres < 1:
        raise ValueError("Parâmetros inválidos.")
    if n_discos == 0:
        return []
    if n_torres < 3:
        if n_torres == 2 and n_discos == 1:
            return [(0, 1)]
        raise ValueError("Com menos de 3 torres só é possível mover no máximo 1 disco.")

    @lru_cache(maxsize=None)
    def custo(n, k):
        if n == 0:
            return 0
        if k == 3:
            return 2 ** n - 1
        if n == 1:
            return 1
        return min(2 * custo(t, k) + custo(n - t, k - 1) for t in range(1, n))

    def melhor_t(n, k):
        return min(range(1, n), key=lambda t: 2 * custo(t, k) + custo(n - t, k - 1))

    movimentos = []

    def mover(n, origem, destino, livres):
        if n == 0:
            return
        if n == 1:
            movimentos.append((origem, destino))
            return
        k = len(livres) + 2
        if k == 3:
            aux = livres[0]
            mover(n - 1, origem, aux, [destino])
            movimentos.append((origem, destino))
            mover(n - 1, aux, destino, [origem])
            return
        t = melhor_t(n, k)
        aux = livres[0]
        resto = livres[1:]
        mover(t, origem, aux, [destino] + resto)
        mover(n - t, origem, destino, resto)
        mover(t, aux, destino, [origem] + resto)

    mover(n_discos, 0, n_torres - 1, list(range(1, n_torres - 1)))
    return movimentos