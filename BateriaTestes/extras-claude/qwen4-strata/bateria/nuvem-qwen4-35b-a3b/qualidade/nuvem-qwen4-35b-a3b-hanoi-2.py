from functools import lru_cache

_INF = float("inf")


def hanoi(n_discos=8, n_torres=5):
    """Resolve a Torre de Hanói generalizada (algoritmo de Frame-Stewart).

    Move todos os n_discos discos da torre 0 para a torre n_torres - 1,
    nuncaplacing um disco maior sobre um menor, com o menor número de
    movimentos possível. Retorna a lista de movimentos (origem, destino).
    """
    if n_discos < 0 or n_torres < 2:
        raise ValueError("requer n_discos >= 0 e n_torres >= 2")
    if n_discos > 1 and n_torres < 3:
        raise ValueError("com 2 torres só é possível mover 1 disco")

    @lru_cache(maxsize=None)
    def custo(n, k):
        """Menor número de movimentos para n discos com k torres."""
        if n == 0:
            return 0
        if k >= 3:
            return min(2 * custo(i, k) + custo(n - i, k - 1)
                       for i in range(1, n))
        return 1 if n == 1 else _INF  # k == 2: inviável para n >= 2

    @lru_cache(maxsize=None)
    def melhor_divisao(n, k):
        return min(range(1, n),
                   key=lambda i: 2 * custo(i, k) + custo(n - i, k - 1))

    movimentos = []

    def mover(n, origem, destino, torres):
        if n <= 0:
            return
        if n == 1:
            movimentos.append((origem, destino))
            return
        if len(torres) == 2:  # inalcançável sob a divisão ótima
            raise RuntimeError("divisão inviável")
        i = melhor_divisao(n, len(torres))
        aux = next(t for t in sorted(torres) if t != origem and t != destino)
        mover(i, origem, aux, torres)                    # topo i, todas as torres
        mover(n - i, origem, destino, torres - {aux})    # restante, k-1 torres
        mover(i, aux, destino, torres)                   # topo i, todas as torres

    mover(n_discos, 0, n_torres - 1, frozenset(range(n_torres)))
    return movimentos


if __name__ == "__main__":
    n, t = 8, 5
    movs = hanoi(n, t)

    # Validação: reproduz os movimentos e confere as regras.
    torres = [list(range(n, 0, -1))] + [[] for _ in range(t - 1)]
    for o, d in movs:
        disco = torres[o].pop()
        assert not torres[d] or torres[d][-1] > disco, f"movimento inválido: {(o, d)}"
        torres[d].append(disco)
    assert torres[t - 1] == list(range(n, 0, -1))
    assert all(not torres[i] for i in range(t - 1))

    print(f"{len(movs)} movimentos")