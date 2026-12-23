def hanoi(n_discos=8, n_torres=5):
    """Resolve a Torre de Hanói generalizada pelo algoritmo de Frame-Stewart.

    Move n_discos da torre 0 para a torre n_torres-1, devolvendo a lista
    mínima de movimentos como tuplas (origem, destino).
    """
    from functools import lru_cache

    if n_torres < 3:
        raise ValueError("n_torres deve ser >= 3")
    if n_discos < 0:
        raise ValueError("n_discos deve ser >= 0")

    @lru_cache(maxsize=None)
    def num_movs(n, t):
        """Número mínimo de movimentos (Frame-Stewart) para n discos e t torres."""
        if n == 0:
            return 0
        if t == 3:
            return (1 << n) - 1
        if n == 1:
            return 1
        return min(2 * num_movs(k, t) + num_movs(n - k, t - 1)
                   for k in range(1, n))

    @lru_cache(maxsize=None)
    def melhor_k(n, t):
        """Escolhe k (discos de topo estacionados) que minimiza o total."""
        return min(range(1, n),
                   key=lambda k: 2 * num_movs(k, t) + num_movs(n - k, t - 1))

    def mover(n, origem, destino, auxiliares):
        """Gera os movimentos de n discos usando origem, destino e auxiliares."""
        if n == 0:
            return []
        t = len(auxiliares) + 2
        if t == 3:  # caso clássico com 3 torres
            intermediaria = auxiliares[0]
            return (mover(n - 1, origem, intermediaria, (destino,)) +
                    [(origem, destino)] +
                    mover(n - 1, intermediaria, destino, (origem,)))
        if n == 1:
            return [(origem, destino)]
        k = melhor_k(n, t)
        estacionamento = auxiliares[0]
        restantes = auxiliares[1:]
        return (mover(k, origem, estacionamento, (destino,) + restantes) +   # 1) k menores para uma torre auxiliar
                mover(n - k, origem, destino, restantes) +                   # 2) os n-k maiores para o destino (t-1 torres)
                mover(k, estacionamento, destino, (origem,) + restantes))    # 3) as k menores sobre o destino

    if n_discos == 0:
        return []

    return mover(n_discos, 0, n_torres - 1, tuple(range(1, n_torres - 1)))