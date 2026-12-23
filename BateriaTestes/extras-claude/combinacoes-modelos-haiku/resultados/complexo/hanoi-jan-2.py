def hanoi(n_discos, n_torres):
    def move(n, start, end, via, moves):
        if n == 1:
            moves.append((start, end))
            return
        k = int((n - 1) ** 0.5)
        move(n - k, start, via, end, moves)
        move(k, start, end, via, moves)
        move(n - k, via, end, start, moves)
    
    moves = []
    move(n_discos, 0, n_torres - 1, 1, moves)
    return moves