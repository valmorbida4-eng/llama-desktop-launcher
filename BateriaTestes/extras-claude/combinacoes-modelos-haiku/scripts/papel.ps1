# Para ou inicia um papel do launcher pela API de controle. Uso: papel.ps1 -Papel decider -Modelo m_xxx | -Parar
param([string]$Papel, [string]$Modelo, [switch]$Parar)
$t = (Get-Content "$env:APPDATA\llama-desktop-launcher\control-api-token.txt" -Raw).Trim(); $h = @{ Authorization = "Bearer $t" }
$u = 'http://127.0.0.1:8787/v1/control'
try { Invoke-RestMethod "$u/stop" -Method Post -Headers $h -ContentType 'application/json' -Body (@{ role = $Papel } | ConvertTo-Json) | Out-Null } catch {}
if (-not $Parar) {
  try { Invoke-RestMethod "$u/start" -Method Post -Headers $h -ContentType 'application/json' -Body (@{ role = $Papel; model_id = $Modelo } | ConvertTo-Json) -TimeoutSec 900 | Out-Null; "ok $Papel" }
  catch { "falha $Papel" + ': ' + $_.ErrorDetails.Message }
}
(Invoke-RestMethod "$u/state" -Headers $h).servers | ConvertTo-Json -Compress
