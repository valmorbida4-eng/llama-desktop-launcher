from typing import FrozenSet, List, Optional, Tuple


def hanoi(n_discos: int = 8, n_torres: int = 5) -> List[Tuple[int, int]]:
    """Torre de Hanói generalizada via algoritmo de Frame-Stewart.

    Move todos os discos da torre 0 para a torre n_torres - 1 sem jamais
    colocar um disco maior sobre um menor, com o mínimo número de movimentos.
    Devolve a sequência de movimentos como tuplas (origem, destino).
    """
    if n_torres < 2:
        raise ValueError("São necessárias pelo menos 2 torres.")
    if n_discos < 0:
        raise ValueError("n_discos deve ser >= 0.")
    if n_torres == 2 and n_discos >= 2:
        raise ValueError("Com 2 torres é impossível mover 2 ou mais discos.")

    INF = float("inf")
    torres = tuple(range(n_torres))

    # f[p][n] = mínimo de movimentos para n discos com p torres disponíveis.
    # Frame-Stewart: separa q discos para uma torre auxiliar (usando p torres),
    # move o restante com p-1 torres e depois traz os q discos novamente.
    f: List[List[float]] = [[INF] * (n_discos + 1) for _ in range(n_torres + 1)]
    melhor_q: List[List[Optional[int]]] = [
        [None] * (n_discos + 1) for _ in range(n_torres + 1)
    ]
    for p in range(2, n_torres + 1):
        f[p][0] = 0
        f[p][1] = 1
    for p in range(3, n_torres + 1):
        for n in range(2, n_discos + 1):
            for q in range(1, n):
                custo = 2 * f[p][q] + f[p - 1][n - q]
                if custo < f[p][n]:
                    f[p][n] = custo
                    melhor_q[p][n] = q

    movimentos: List[Tuple[int, int]] = []

    def resolver(discos: int, origem: int, destino: int,
                 disponiveis: FrozenSet[int]) -> None:
        if discos == 0:
            return
        if discos == 1:
            movimentos.append((origem, destino))
            return
        p = len(disponiveis)
        q = melhor_q[p][discos]
        assert q is not None
        auxiliar = next(t for t in disponiveis if t != origem and t != destino)
        sem_auxiliar = disponiveis - {auxiliar}
        resolver(q, origem, auxiliar, disponiveis)           # os q menores -> auxiliar
        resolver(discos - q, origem, destino, sem_auxiliar)  # demais com p-1 torres
        resolver(q, auxiliar, destino, disponiveis)          # os q menores -> destino

    resolver(n_discos, 0, n_torres - 1, frozenset(torres))
    return movimentos