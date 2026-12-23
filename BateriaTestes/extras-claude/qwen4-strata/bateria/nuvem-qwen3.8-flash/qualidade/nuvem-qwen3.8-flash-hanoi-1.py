def hanoi(n_discos=8, n_torres=5):
    """Resolve a Torre de Hanói generalizada pelo algoritmo de Frame-Stewart.

    Move n_discos discos da torre 0 para a torre n_torres-1 com o menor
    número de movimentos, sem empilhar disco maior sobre menor.
    Retorna a lista de movimentos como tuplas (origem, destino).
    """
    if n_discos <= 0:
        return []
    if n_torres < 3:
        if n_discos == 1 and n_torres == 2:
            return [(0, 1)]
        raise ValueError("Com menos de 3 torres, o problema só é solúvel para 1 disco.")

    from functools import lru_cache

    @lru_cache(maxsize=None)
    def custo(n, k):
        """Número mínimo de movimentos para n discos com k torres (Frame-Stewart)."""
        if n == 1:
            return 1
        if k == 3:
            return (1 << n) - 1
        return min(2 * custo(n - t, k) + custo(t, k - 1) for t in range(1, n))

    def resolve(n, src, dst, pegs):
        """Gera os movimentos de n discos de src para dst usando as torres em `pegs`."""
        k = len(pegs)
        if n == 1:
            return [(src, dst)]
        if k == 3:
            aux = next(p for p in pegs if p not in (src, dst))
            return (resolve(n - 1, src, aux, pegs)
                    + [(src, dst)]
                    + resolve(n - 1, aux, dst, pegs))
        # Escolhe t: tamanho do bloco inferior que desvia pela torre congelada
        t = min(range(1, n), key=lambda x: 2 * custo(n - x, k) + custo(x, k - 1))
        aux = next(p for p in pegs if p not in (src, dst))
        restantes = tuple(p for p in pegs if p != aux)
        return (resolve(n - t, src, aux, pegs)      # topo (n-t) discos para aux, com todas as k torres
                + resolve(t, src, dst, restantes)   # base t discos para dst, sem usar aux
                + resolve(n - t, aux, dst, pegs))   # topo (n-t) discos de aux para dst

    return resolve(n_discos, 0, n_torres - 1, tuple(range(n_torres)))