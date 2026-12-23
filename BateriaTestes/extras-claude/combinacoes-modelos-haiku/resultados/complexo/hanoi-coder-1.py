def hanoi(n_discos, n_torres, origem=0, destino=n_torres-1, auxiliar=None):
    if auxiliar is None:
        auxiliar = n_torres - 2
    if n_discos == 1:
        return [(origem, destino)]
    else:
        return hanoi(n_discos - 1, n_torres, origem, auxiliar, destino) + \
               hanoi(1, n_torres, origem, destino, auxiliar) + \
               hanoi(n_discos - 1, n_torres, auxiliar, destino, origem)