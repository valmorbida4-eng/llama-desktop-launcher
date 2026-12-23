```python
from functools import lru_cache

_INF = float("inf")


def hanoi(n_discos=8, n_torres=5):
    """
    Torre de Hanói generalizada (algoritmo de Frame-Stewart).

    Move n_discos discos da torre 0 para a torre n_torres - 1, nunca
    colocando um disco maior sobre um menor, com o menor número de
    movimentos possível.

    Retorna a lista de movimentos [(origem, destino), ...].
    """
    if n_torres < 2: