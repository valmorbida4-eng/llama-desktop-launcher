# Para o chat do launcher e sobe o Qwen2.5-Coder 7B na GPU (CUDA b12359) em 127.0.0.1:18080 para os testes.
param([switch]$Parar)
$t = (Get-Content "$env:APPDATA\llama-desktop-launcher\control-api-token.txt" -Raw).Trim(); $h = @{ Authorization = "Bearer $t" }
if ($Parar) { Get-CimInstance Win32_Process -Filter "Name='llama-server.exe'" | Where-Object { $_.CommandLine -match '--port 18080' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'coder parado'; return }
try { Invoke-RestMethod http://127.0.0.1:8787/v1/control/stop -Method Post -Headers $h -ContentType 'application/json' -Body '{"role":"chat"}' | Out-Null } catch {}
# MOTOR: pasta do llama.cpp CUDA instalado pelo launcher; MODELS_DIR: pasta dos GGUF (a mesma configurada no launcher).
$exe = Join-Path $env:MOTOR 'llama-server.exe'
$m = Join-Path $env:MODELS_DIR 'Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf'
$p = Start-Process $exe -ArgumentList "-m `"$m`" -ngl 99 -c 16384 -fa on --parallel 2 --alias coder-chat --host 127.0.0.1 --port 18080" -WindowStyle Hidden -PassThru -RedirectStandardError "$env:TEMP\server_coder_chat.log"
for ($i = 0; $i -lt 90; $i++) { try { if ((Invoke-RestMethod http://127.0.0.1:18080/health -TimeoutSec 2).status -eq 'ok') { "coder pronto pid $($p.Id) em $i s"; break } } catch {}; Start-Sleep 1 }
