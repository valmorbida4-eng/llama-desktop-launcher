param([int]$Porta = 8080)
# Chave opcional: so e preciso definir API_KEY se o servidor exigir.
$k = if ($env:API_KEY) { $env:API_KEY } else { 'sem-chave' }
$perguntas = @(
  'Em uma frase, em português: qual a capital do Paraná e um ponto turístico dela?',
  'Escreva em português, em cerca de 250 palavras, como funciona uma cooperativa agroindustrial e quais as vantagens para o produtor rural.',
  'Escreva uma função Python is_prime(n) eficiente e um exemplo de uso. Responda só com o código.'
)
foreach ($p in $perguntas) {
  $body = @{model='modelo-local'; messages=@(@{role='user'; content=$p}); max_tokens=2500; temperature=0} | ConvertTo-Json -Depth 4
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $r = Invoke-RestMethod -Method Post "http://127.0.0.1:$Porta/v1/chat/completions" -Headers @{Authorization="Bearer $k"} -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 600
  $t = $r.timings
  $acc = if ($t.draft_n) { [int](100 * $t.draft_n_accepted / $t.draft_n) } else { '-' }
  "=== {0:N1}s | {1} tokens | {2:N1} tok/s | MTP aceito {3}% | prompt {4:N0} tok/s" -f $sw.Elapsed.TotalSeconds, $t.predicted_n, $t.predicted_per_second, $acc, $t.prompt_per_second
  $c = $r.choices[0].message.content
  if ($c.Length -gt 1500) { $c.Substring(0,1500) + ' [...]' } else { $c }
}
nvidia-smi --query-gpu=memory.used --format=csv,noheader
