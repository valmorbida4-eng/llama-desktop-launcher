def hanoi(n_discos, n_torres):
    def hanoi_recursive(n, source, target, auxiliary):
        if n == 1:
            return [(source, target)]
        moves = []
        moves += hanoi_recursive(n - 1, source, auxiliary, target)
        moves += [(source, target)]
        moves += hanoi_recursive(n - 1, auxiliary, target, source)
        return moves

    if n_torres == 3:
        return hanoi_recursive(n_discos, 0, n_torres - 1, 1)
    else:
        moves = []
        for i in range(n_discos):
            moves += hanoi_recursive(i + 1, 0, n_torres - 1, 1)
            moves += hanoi_recursive(n_discos - i - 1, 1, n_torres - 1, 0)
        return moves

# Exemplo de uso:
print(hanoi(2, 5))