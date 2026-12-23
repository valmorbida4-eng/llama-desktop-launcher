def hanoi(n_discos=8, n_torres=5):
    """
    Resolve a Torre de Hanói generalizada (quebra-cabeças de Reve) pelo
    algoritmo de Frame-Stewart, com o menor número de movimentos conhecido.

    Parâmetros:
      n_discos: número de discos (1 = menor, n_discos = maior)
      n_torres: número de torres (0 .. n_torres-1)

    Retorna:
      lista de movimentos (origem, destino), movendo todos os discos da
      torre 0 para a torre n_torres-1, sem nunca colocar um disco maior
      sobre um menor.
    """
    if n_discos < 0 or n_torres < 1:
        raise ValueError("n_discos deve ser >= 0 e n_torres deve ser >= 1")

    origem, destino = 0, n_torres - 1
    if n_discos == 0 or origem == destino:
        return []

    INF = float('inf')
    # T[m][n] = movimentos mínimos (Frame-Stewart) para n discos com m torres
    T = [[INF] * (n_discos + 1) for _ in range(n_torres + 1)]
    for m in range(1, n_torres + 1):
        T[m][0] = 0
    for m in range(2, n_torres + 1):
        T[m][1] = 1
    for n in range(2, n_discos + 1):
        for m in range(2, n_torres + 1):
            T[m][n] = min(2 * T[m][k] + T[m - 1][n - k] for k in range(1, n))

    if T[n_torres][n_discos] == INF:
        raise ValueError(f"impossível: {n_discos} disco(s) com {n_torres} torre(s)")

    moves = []

    def gera(m, orig, dest, n, torres):
        # Move n discos de `orig` para `dest` usando as m torres em `torres`.
        if n == 0:
            return
        if n == 1:
            moves.append((orig, dest))
            return
        k = min(range(1, n),
                key=lambda k: 2 * T[m][k] + T[m - 1][n - k])
        aux = next(t for t in torres if t != orig and t != dest)

        # 1) k discos pequenos: origem -> aux (m torres)
        gera(m, orig, aux, k, torres)
        # 2) n-k discos grandes: origem -> destino (m-1 torres, sem aux)
        reduzido = [t for t in torres if t != aux]
        gera(m - 1, orig, dest, n - k, reduzido)
        # 3) k discos pequenos: aux -> destino (m torres)
        gera(m, aux, dest, k, torres)

    gera(n_torres, origem, destino, n_discos, list(range(n_torres)))
    return moves