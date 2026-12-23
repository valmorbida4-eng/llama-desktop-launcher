from functools import lru_cache


def hanoi(n_discos=8, n_torres=5):
    """
    Torre de Hanói generalizada (algoritmo de Frame-Stewart).

    Move os `n_discos` discos da torre 0 para a torre n_torres-1, usando
    `n_torres` torres, sem jamais colocar um disco maior sobre um menor e
    com o menor número de movimentos dado pela conjectura de Frame-Stewart:

        F(n, k) = min_{1 <= j < n} [ 2*F(j, k) + F(n - j, k - 1) ]
        F(0, k) = 0 ;  F(1, k) = 1 ;  F(n, 2) = infinito (impossível)

    Parâmetros
    ----------
    n_discos  : quantidade de discos (tamanho 1 = menor ... n = maior)
    n_torres  : quantidade total de torres (>= 3 quando ha discos)

    Retorno
    -------
    Lista de tuplas (origem, destino) com as torres numeradas de 0 a n_torres-1.
    """
    if not isinstance(n_discos, int) or not isinstance(n_torres, int):
        raise TypeError("n_discos e n_torres devem ser inteiros")
    if n_discos < 0:
        raise ValueError("n_discos deve ser >= 0")
    if n_torres < 1:
        raise ValueError("n_torres deve ser >= 1")
    if n_discos > 0 and n_torres < 3:
        raise ValueError("sao necessarias pelo menos 3 torres para mover discos")

    # ------------------------------------------------------------------
    # 1) Numero minimo de movimentos
    # ------------------------------------------------------------------
    @lru_cache(maxsize=None)
    def movimentos_minimos(n, k):
        if n == 0:
            return 0
        if n == 1:
            return 1
        if k < 2:
            return float("inf")
        if k == 2:
            return float("inf")  # com 2 torres (n >= 2) e impossivel
        return min(2 * movimentos_minimos(j, k) + movimentos_minimos(n - j, k - 1)
                   for j in range(1, n))

    # ------------------------------------------------------------------
    # 2) Melhor particao j (discos que vao para a torre auxiliar)
    # ------------------------------------------------------------------
    @lru_cache(maxsize=None)
    def melhor_j(n, k):
        if n < 2:
            return n
        return min(range(1, n),
                   key=lambda j: 2 * movimentos_minimos(j, k)
                                 + movimentos_minimos(n - j, k - 1))

    # ------------------------------------------------------------------
    # 3) Geracao dos movimentos
    # ------------------------------------------------------------------
    def resolver(n, k, origem, destino, livres):
        """
        Move `n` discos de `origem` para `destino` usando k torres,
        sendo `livres` a lista das k-2 torres vazias restantes.
        """
        if n == 0:
            return
        if n == 1:
            yield (origem, destino)
            return

        j = melhor_j(n, k)
        aux = livres[0]          # torre que recebe os j discos menores
        resto = livres[1:]       # demais torres vazias

        # a) j discos: origem -> aux, usando todas as k torres
        yield from resolver(j, k, origem, aux, [destino] + resto)

        # b) n - j discos: origem -> destino, usando k-1 torres (aux ocupada)
        yield from resolver(n - j, k - 1, origem, destino, resto)

        # c) j discos: aux -> destino, usando todas as k torres (origem livre)
        yield from resolver(j, k, aux, destino, livres)

    sequencia = list(resolver(n_discos, n_torres, 0, n_torres - 1,
                              list(range(1, n_torres - 1))))

    assert len(sequencia) == movimentos_minimos(n_discos, n_torres)
    return sequencia


def validar(movimentos, n_discos, n_torres):
    """Checagem de sanidade: pilhas validas e origem/destino corretos."""
    torres = [[] for _ in range(n_torres)]
    torres[0] = list(range(n_discos, 0, -1))  # maior embaixo
    for origem, destino in movimentos:
        assert 0 <= origem < n_torres and 0 <= destino < n_torres
        assert torres[origem], f"torre {origem} vazia"
        disco = torres[origem].pop()
        assert not torres[destino] or torres[destino][-1] > disco, "disco maior sobre menor"
        torres[destino].append(disco)
    assert torres[n_torres - 1] == list(range(n_discos, 0, -1))
    return True


if __name__ == "__main__":
    for discos in range(0, 9):
        for torres in (3, 4, 5):
            m = hanoi(discos, torres)
            validar(m, discos, torres)
            print(f"discos={discos:2d} torres={torres} movimentos={len(m)}")
    print(hanoi(3, 3))
    print(hanoi(4, 4))
    print(hanoi(8, 5))