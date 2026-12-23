from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    """
    Torre de Hanói generalizada (algoritmo de Frame-Stewart).

    Transfere os n_discos discos da torre 0 para a torre n_torres-1,
    sem nunca colocar um disco maior sobre um menor, com o menor número
    de movimentos possível. Devolve a lista de movimentos na forma de
    tuplas (origem, destino), com as torres numeradas de 0 a n_torres-1.
    """
    if n_discos < 0:
        raise ValueError("n_discos deve ser um inteiro >= 0")
    if n_torres < 1:
        raise ValueError("n_torres deve ser um inteiro >= 1")
    if n_discos == 0:
        return []
    if n_torres < 2:
        raise ValueError("são necessárias pelo menos 2 torres")
    if n_discos >= 2 and n_torres < 3:
        raise ValueError("com 2 ou mais discos são necessárias pelo menos 3 torres")

    INF = float("inf")

    @lru_cache(maxsize=None)
    def minimo(n, k):
        """Número mínimo de movimentos para n discos usando k torres."""
        if n <= 0:
            return 0
        if n == 1:
            return 1
        if k < 3:
            return INF          # inviável: 1 torre não move nada; 2 torres só servem p/ 1 disco
        return min(2 * minimo(s, k) + minimo(n - s, k - 1)
                   for s in range(1, n))

    movimentos = []

    def mover(n, origem, destino, torres):
        """Move n discos de origem para destino usando apenas as torres em `torres`."""
        if n <= 0:
            return
        if n == 1:
            movimentos.append((origem, destino))
            return

        livres = [p for p in torres if p != origem and p != destino]

        # melhor partição de Frame-Stewart: isolar s discos numa torre auxiliar
        s = min(range(1, n),
                key=lambda m: 2 * minimo(m, len(torres)) + minimo(n - m, len(torres) - 1))

        inter = livres[0]                                   # torre que recebe os s discos
        meio = (origem, destino) + tuple(livres[1:])       # restantes k-1 torres

        mover(s, origem, inter, torres)                    # s discos, com todas as torres
        mover(n - s, origem, destino, meio)                # restantes, com k-1 torres
        mover(s, inter, destino, torres)                   # s discos da auxiliar ao destino

    mover(n_discos, 0, n_torres - 1, tuple(range(n_torres)))
    return movimentos