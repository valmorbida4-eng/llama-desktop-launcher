from typing import Iterable, List, Sequence, Tuple


def hanoi(n_discos: int = 8, n_torres: int = 5) -> Sequence[Tuple[int, int]]:
    if n_discos <= 0:
        return ()
    if n_torres <= 1:
        raise ValueError("É需要 pelo menos duas torres para mover discos.")

    def rec(n: int, t: int) -> Tuple[Tuple[int, int], ...]:
        if n == 0:
            return ()

        if t == 2:
            return ((n, 0, 1),)

        best: Tuple[Tuple[int, int], ...] | None = None
        best_count = float("inf")

        for m in range(1, n):
            sub1 = rec(n - m, t)
            sub2 = rec(m, t - 1)
            count = len(sub1) + len(sub2)
            if count < best_count:
                best_count = count
                best = sub1 + sub2

        return best if best is not None else ()

    return tuple(rec(n_discos, n_torres))


def moves_as_tuple(n_discos: int = 8, n_torres: int = 5) -> Tuple[Tuple[int, int], ...]:
    if n_torres <= 1:
        raise ValueError("É需要 pelo menos duas torres para mover discos.")

    def rec(n: int, t: int, src: int = 0, dst: int = t - 1) -> Tuple[Tuple[int, int], ...]:
        if n == 0:
            return ()

        if t == 2:
            return ((n, src, dst),)

        best: Tuple[Tuple[int, int], ...] | None = None
        best_count = float("inf")

        for m in range(1, n):
            sub1 = rec(n - m, t - 1, src, dst)
            sub2 = rec(m, t - 1, dst, src)
            count = len(sub1) + len(sub2)
            if count < best_count:
                best_count = count
                best = sub1 + sub2

        return best if best is not None else ()

    return tuple(rec(n_discos, n_torres))


def assert_valid(moves: Iterable[Tuple[int, int]], n_torres: int = 5) -> None:
    for origin, destination in moves:
        if origin == destination:
            raise ValueError("Movimento inválido: origem e destino são iguais.")
        if origin < 0 or destination < 0:
            raise ValueError("Movimento inválido: índice de torre fora do intervalo.")
        if origin >= n_torres or destination >= n_torres:
            raise ValueError("Movimento inválido: índice de torre fora do intervalo.")


if __name__ == "__main__":
    result = tuple(hanoi(n_discos=8, n_torres=5))
    assert_valid(result)
    print(len(result), "movimentos")
    print(result)