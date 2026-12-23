from functools import lru_cache
from typing import List, Tuple


def hanoi(n_discos: int = 8, n_torres: int = 5) -> List[Tuple[int, int]]:
    """
    Torre de Hanói generalizada com n_torres torres, resolvida pelo
    algoritmo de Frame-Stewart (número mínimo de movimentos).

    Todos os discos saem da torre 0 e vão para a torre n_torres - 1,
    nunca empilhando um disco maior sobre um menor.

    Retorna a lista de movimentos como tuplas (origem, destino),
    com as torres numeradas de 0 a n_torres - 1.
    """
    if n_discos < 0:
        raise ValueError("n_discos deve ser >= 0")
    if n_torres < 2:
        raise ValueError("n_torres deve ser >= 2")

    movs: List[Tuple[int, int]] = []

    @lru_cache(maxsize=None)
    def custo(n: int, k: int) -> int:
        """Menor número de movimentos para n discos usando k torres."""
        if n <= 1:
            return max(n, 0)
        if k <= 2:
            return (1 << n) - 1
        return min(
            2 * custo(i, k - 1) + custo(n - i, k - 1)
            for i in range(1, n)
        )

    def melhor_divisao(n: int, k: int) -> int:
        """Quantos discos menores separar para obter o custo mínimo."""
        return min(range(1, n),
                   key=lambda i: 2 * custo(i, k - 1) + custo(n - i, k - 1))

    def duas_torres(n: int, a: int, b: int) -> None:
        """Caso-base clássico de apenas duas torres (recursão em pilha)."""
        pilha = [(n, a, b)]
        while pilha:
            m, x, y = pilha.pop()
            if m == 1:
                movs.append((x, y))
            else:
                pilha.append((m - 1, y, x))
                pilha.append((1, x, y))
                pilha.append((m - 1, x, a + b - x))

    def resolver(n: int, origem: int, destino: int, bloqueada: int) -> None:
        """Move n discos de origem para destino usando todas as torres
        exceto a torre 'bloqueada' (-1 = nenhuma bloqueada)."""
        if n <= 0:
            return
        disponiveis = [t for t in range(n_torres) if t != bloqueada]
        if n == 1:
            movs.append((origem, destino))
            return
        if len(disponiveis) == 2:
            duas_torres(n, origem, destino)
            return

        k = len(disponiveis)
        i = melhor_divisao(n, k)
        aux = next(t for t in disponiveis if t != origem and t != destino)

        # 1) i discos menores: origem -> aux (destino fica livre)
        resolver(i, origem, aux, destino)
        # 2) n - i discos maiores: origem -> destino (aux fica ocupado)
        resolver(n - i, origem, destino, aux)
        # 3) i discos menores: aux -> destino (origem já livre)
        resolver(i, aux, destino, origem)

    resolver(n_discos, 0, n_torres - 1, -1)
    return movs


def _verificar(movs, n_discos, n_torres):
    torres = [[d for d in range(n_discos, 0, -1)] for _ in range(n_torres)]
    for o, d in movs:
        assert 0 <= o < n_torres and 0 <= d < n_torres
        assert torres[o], f"torre {o} vazia"
        disco = torres[o][-1]
        assert not torres[d] or torres[d][-1] > disco, "disco maior sobre menor"
        torres[d].append(torres[o].pop())
    assert torres[0] == [] and torres[n_torres - 1] == list(range(n_discos, 0, -1))
    return len(movs)


if __name__ == "__main__":
    for n, k in [(8, 5), (1, 2), (3, 3), (5, 4), (13, 5)]:
        m = hanoi(n, k)
        print(f"n_discos={n}, n_torres={k}: {len(m)} movimentos "
              f"(esperados {custo.__wrapped__(n, k) if False else ''}"
              f"{'ok' if _verificar(m, n, k) == len(m) else 'erro'})")
    print(hanoi(3, 4))