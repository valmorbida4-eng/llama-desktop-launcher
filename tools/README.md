# Verificação offline da revisão 49

## Temporários do electron-winstaller

O adaptador cobre o uso de `temp.track()` e `promisify(temp.mkdir)('si-')`
em electron-winstaller 5.4.0. Não implementa a API completa de temp.
Cada limpeza reserva a entrada antes de qualquer espera. Uma troca detectada
antes do rename fica no local. A limpeza move o diretório para uma quarentena
privada no mesmo volume e compara tipo, dispositivo, inode e nascimento de
novo. Se a troca ocorrer durante o rename, o objeto fica na quarentena e
o aviso indica onde recuperá-lo. Restaurar por rename poderia sobrescrever
um terceiro objeto. A remoção recursiva e suas tentativas só usam o caminho
privado. A pasta externa é removida apenas se vazia.

Pressupõe raiz temporária confiável com proteção contra renomeação por
terceiros, modo privado no POSIX e ACL adequada no Windows. Node não oferece
remoção recursiva atômica vinculada à identidade verificada. Um processo com
o mesmo usuário ou privilégios suficientes pode trocar entradas na criação
ou após a última validação, inclusive dentro da árvore. Identificadores
podem ser reutilizados. Interrupções abruptas podem deixar resíduos.

## Backport de node-gyp 12.4.0

Em uma cópia descartável do projeto, com Node 22.12.0, npm 11.21.3
e cache preenchido, execute em Linux:

```sh
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci --offline --engine-strict --no-audit --no-fund
node tests/winstaller-temp.test.js
node tests/tar-stream.test.js
node tests/node-gyp-installed.test.js
node tests/node-gyp-backport.test.js
node tools/node-gyp-backport/verify.js "$(command -v npm)"
```

Use uma instalação confiável do npm e um clone privado com dependências
já verificadas. O verificador aceita o caminho de bin/npm-cli.js ou o
lançador bin/npm com destino literal ../lib/node_modules/npm/bin/npm-cli.js.
O lançador serve apenas para localizar o pacote. Nenhum dos dois é executado.
O teste exige Linux, Node 22.12.0, npm 11.21.3, node-gyp 12.4.0 do npm
e tar 8.1.8 do projeto.

A cópia ignora .bin e tar na raiz de node_modules do npm, inclui o tar
do clone e rejeita links simbólicos e arquivos especiais nas entradas
copiadas. Antes de carregar os pacotes, compara o SHA-256 da árvore com
a referência local desta revisão e verifica install.js separadamente.
A referência fixa nomes, estrutura e conteúdo, sem autenticar o editor
ou a origem da instalação. Uma distribuição reempacotada pode divergir.
Investigue a procedência e as diferenças antes de atualizar a referência.
O runtime, ambiente, adaptador e clone precisam ser confiáveis.

A execução independente usa uma pasta privada em tools/node-gyp-backport
inclusive para TMPDIR do node-gyp. A limpeza verifica a identidade da pasta
e recusa uma substituição detectada. Pressupõe árvore estável e diretórios
pais protegidos. As verificações por caminho não eliminam corridas com
processos que podem alterar as entradas. Interrupções podem deixar resíduos.

Só a cópia recebe a adaptação do pipeline. O transporte simulado fornece
o arquivo e SHASUMS256.txt, sem comprovar autenticidade remota. O teste
exercita ShaSum, filtro e extração reais. Em erro de checksum e interrupção,
confere chamadas a commands.remove simulado. Não verifica remoção real,
restauração do estado anterior ou atomicidade do rollback. Também não cobre
rede, compilação, node.lib do Windows ou empacotamento.

O pacote local `tools/node-gyp-backport/package` deriva do tarball npm
`node-gyp-12.4.0.tgz` mantido ao lado, com SHA-256
`c5651a4fa92942a36cf30e0f043119d4889e26e25f30ae28b8cecc16e705bf29`
e integridade npm `sha512-OMcPNvqTCFUnNaBlmdgq+lfNqY7gTiSmNRDjY3uAXRyudeKZEZxu3CLtjMQrx4zZxCX2b/mpNqTtwuCJgXhHkw==`.
As alterações são: adaptação do estágio de extração em lib/install.js,
acréscimo de lib/extract-stream.js, tar fixado em 8.1.8, undici fixado
em 6.29.1 e remoção das dependências e scripts de desenvolvimento do
manifesto local. O pacote local é usado pelo override de @electron/rebuild.
O teste de headers instalado simula o transporte e a remoção de rollback;
não comprova download remoto nem remoção real. Para builds offline, os
headers reais apropriados à versão alvo devem estar disponíveis localmente.
