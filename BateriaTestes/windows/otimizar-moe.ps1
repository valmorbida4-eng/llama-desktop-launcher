# Mede a velocidade de um modelo MoE em algumas configurações de 12K (1 pedido de 300 tokens, 2 vezes)
# para escolher o ajuste antes da bateria. Uso: .\otimizar-moe.ps1 <rotulo> <caminho.gguf>
param([string]$Rotulo, [string]$Modelo)
Set-Location $PSScriptRoot
$base = @('-m', $Modelo, '-c', '12288', '-fa', 'on', '-lv', '4')
$cfgs = [ordered]@{
  'fitt256'        = @('-fit', 'on', '-fitt', '256')
  'fitt128'        = @('-fit', 'on', '-fitt', '128')
  'fitt128-ub1024' = @('-fit', 'on', '-fitt', '128', '-b', '2048', '-ub', '1024')
  'fitt512'        = @('-fit', 'on', '-fitt', '512')
}
foreach ($k in $cfgs.Keys) { node .\teste-velocidade.js "$Rotulo-$k" @base @($cfgs[$k]) 2>&1 | Select-String -Pattern 'tok/s|offloaded|model buffer|não subiu' }
