from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    if n_discos < 0 or n_torres < 2 or (n_discos > 1 and n_torres < 3):
        raise ValueError("Parâmetros inválidos para a Torre de Hanói")

    @lru_cache(maxsize=None)
    def custo(n, k):
        if n == 0:
            return 0
        if k == 2:
            return 1 if n == 1 else float("inf")
        if k == 3:
            return 2**n - 1
        return min(2 * custo(i, k) + custo(n - i, k - 1) for i in range(1, n + 1))

    movimentos = []

    def mover(n, pinos, origem, destino):
        if n == 0:
            return
        k = len(pinos)
        if k == 3:
            aux = next(p for p in pinos if p not in (origem, destino))
            mover(n - 1, pinos, origem, aux)
            movimentos.append((origem, destino))
            mover(n - 1, pinos, aux, destino)
            return

        aux = next(p for p in pinos if p not in (origem, destino))
        i = min(range(1, n + 1), key=lambda j: 2 * custo(j, k) + custo(n - j, k - 1))
        mover(i, pinos, origem, aux)
        mover(n - i, [p for p in pinos if p != aux], origem, destino)
        mover(i, pinos, aux, destino)

    mover(n_discos, list(range(n_torres)), 0, n_torres - 1)
    return movimentos