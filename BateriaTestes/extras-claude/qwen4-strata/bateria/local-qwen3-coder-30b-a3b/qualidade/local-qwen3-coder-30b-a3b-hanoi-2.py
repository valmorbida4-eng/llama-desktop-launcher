def hanoi(n_discos=8, n_torres=5):
    def frame_stewart(n, a, b, c):
        if n == 0:
            return []
        if n == 1:
            return [(a, b)]
        if n == 2:
            return [(a, c), (a, b), (c, b)]
        
        # Escolhe o número ótimo de discos para mover para a torre auxiliar
        k = n - int((2**((n-1)//2)) - 1)
        moves = []
        moves.extend(frame_stewart(k, a, c, b))
        moves.extend(frame_stewart(n - k, a, b, c))
        moves.extend(frame_stewart(k, c, b, a))
        return moves
    
    # Para torres >= 3, o algoritmo de Frame-Stewart é usado
    # Para 3 torres, usamos o algoritmo clássico de 3 torres (2^n - 1 movimentos)
    if n_torres == 3:
        def hanoi_3(n, a, b, c):
            if n == 0:
                return []
            return hanoi_3(n-1, a, c, b) + [(a, b)] + hanoi_3(n-1, c, b, a)
        return hanoi_3(n_discos, 0, 2, 1)
    else:
        return frame_stewart(n_discos, 0, n_torres - 1, 1)