def hanoi(n_discos=8, n_torres=5):
    """
    Resolve a Torre de Hanói com n_torres torres (Frame-Stewart) e n_discos discos.
    Devolve a lista de movimentos como tuplas (origem, destino).
    """
    if n_torres < 3:
        raise ValueError("Precisa de pelo menos 3 torres.")

    moves = []

    def move(n, src, dst, aux):
        if n == 0:
            return

        if n <= 3 or len(aux) == 1:
            # caso base: usar apenas src, dst e um spare (recursivo, com 3 torres)
            move(n - 1, src, aux[0] if len(aux) else dst)
            moves.append((src, dst))
            move(n - 1, aux[0], dst, aux[0])
            return

        # escolha de x: menor number of disks such that n - x can be moved
        # com menos torres; x é o número de discos a mover para um spare
        x = 0
        for i in range(1, n):
            # menor i tal que (n - i) <= (len(aux) - 1) (pode mover com menos torres)
            if n - i <= len(aux) - 1:
                x = i
                break

        # mover os n-x discos do topo para um spare (usando todas as torres)
        for spare in aux:
            move(n - x, src, spare, tuple(
                [t for t in aux if t != spare]))
        # mover os x discos de base para dst, usando apenas src, dst e o spare
        # que recebeu os discos do topo (o spare que escolhi para receber os n-x)
        # (usando menos torres, mas com o spare que tem os discos do topo)
        move(x, src, dst, aux[0])

    # chamada principal: mover todos os discos da torre 0 para a torre n_torres-1
    move(n_discos, 0, n_torres - 1, tuple(range(1, n_torres - 1)))

    return moves