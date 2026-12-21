# Gera versões "surradas" de uma imagem de documento: inclinação, papel amarelado, manchas, dobras, ruído, desbotamento, baixa resolução, JPEG forte.
param([string]$Origem, [int]$CortarAltura = 0)
Add-Type -AssemblyName System.Drawing
$d = Split-Path $Origem; $base = [IO.Path]::GetFileNameWithoutExtension($Origem)
$rnd = New-Object System.Random 42
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'

function Salvar($bmp, $nome, [long]$q) {
  $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
  $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $q
  $bmp.Save((Join-Path $d $nome), $enc, $ep)
}
function Ruido($bmp, [int]$pontos, [int]$escuro) {
  for ($i = 0; $i -lt $pontos; $i++) {
    $x = $rnd.Next($bmp.Width); $y = $rnd.Next($bmp.Height); $c = $rnd.Next(20, $escuro)
    $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($c, $c, $c))
  }
}
function Nivel($escala, $angulo, $papel, $contraste, $brilho, $manchas, $dobras, $pontos, $desfoque, $q, $binario, $nome) {
  $src = [System.Drawing.Image]::FromFile($Origem)
  $h0 = if ($CortarAltura -gt 0) { $CortarAltura } else { $src.Height }
  $w = [int]($src.Width * $escala); $h = [int]($h0 * $escala)
  # desfoque: reduz mais e amplia de volta
  $wb = [int]($w / $desfoque); $hb = [int]($h / $desfoque)
  $pequeno = New-Object System.Drawing.Bitmap $wb, $hb
  $g = [System.Drawing.Graphics]::FromImage($pequeno); $g.InterpolationMode = 'HighQualityBilinear'
  $g.Clear([System.Drawing.Color]::FromArgb($papel[0], $papel[1], $papel[2]))
  $g.TranslateTransform($wb / 2, $hb / 2); $g.RotateTransform($angulo); $g.TranslateTransform(-$wb / 2, -$hb / 2)
  $cm = New-Object System.Drawing.Imaging.ColorMatrix
  $cm.Matrix00 = $contraste; $cm.Matrix11 = $contraste * 0.97; $cm.Matrix22 = $contraste * 0.88; $cm.Matrix33 = 1; $cm.Matrix44 = 1
  $cm.Matrix40 = $brilho; $cm.Matrix41 = $brilho * 0.95; $cm.Matrix42 = $brilho * 0.8
  $ia = New-Object System.Drawing.Imaging.ImageAttributes; $ia.SetColorMatrix($cm)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $wb, $hb), 0, 0, $src.Width, $h0, [System.Drawing.GraphicsUnit]::Pixel, $ia)
  $g.Dispose(); $src.Dispose()
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode = 'Bilinear'
  $g.DrawImage($pequeno, 0, 0, $w, $h); $pequeno.Dispose()
  # manchas de café/graxa (elipses translúcidas)
  for ($i = 0; $i -lt $manchas; $i++) {
    $mw = $rnd.Next([int]($w * 0.08), [int]($w * 0.22)); $mh = [int]($mw * (0.6 + $rnd.NextDouble() * 0.6))
    $b = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb($rnd.Next(60, 110), 120, 80, 30))
    $g.FillEllipse($b, $rnd.Next($w - $mw), $rnd.Next($h - $mh), $mw, $mh)
    $p = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(120, 90, 55, 20)), 2
    $g.DrawEllipse($p, $rnd.Next($w - $mw), $rnd.Next($h - $mh), $mw, $mh)
  }
  # dobras: faixa clara com borda escura
  for ($i = 0; $i -lt $dobras; $i++) {
    $x = [int]($w * (0.3 + 0.4 * $rnd.NextDouble()))
    $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(70, 255, 255, 255))), $x, 0, 6, $h)
    $g.DrawLine((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(150, 60, 50, 40)), 1), $x + 6, 0, $x + 3, $h)
    $y = [int]($h * (0.35 + 0.3 * $rnd.NextDouble()))
    $g.DrawLine((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(140, 60, 50, 40)), 1), 0, $y, $w, $y + 4)
  }
  $g.Dispose()
  Ruido $bmp $pontos 160
  if ($binario) {
    for ($y = 0; $y -lt $bmp.Height; $y++) { for ($x = 0; $x -lt $bmp.Width; $x++) {
      $c = $bmp.GetPixel($x, $y); $l = ($c.R + $c.G + $c.B) / 3 + $rnd.Next(-12, 12)
      $v = if ($l -lt $binario) { 0 } else { 255 }; $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($v, $v, $v)) } }
  }
  Salvar $bmp $nome $q
  "{0}: {1}x{2}, {3} bytes" -f $nome, $w, $h, (Get-Item (Join-Path $d $nome)).Length
  $bmp.Dispose()
}
# nível 1 "surrada": papel amarelado, inclinada 4°, 2 manchas, 1 dobra, ruído, JPEG 25
Nivel 0.85 4 @(228, 216, 186) 0.8 0.05 2 1 2500 1.3 25 0 "$base-1-surrada.jpg"
# nível 2 "muito ruim": desbotada (impressão térmica), baixa resolução e desfocada, 4 manchas, 2 dobras, muito ruído, JPEG 15
Nivel 0.75 -5.5 @(214, 200, 165) 0.6 0.22 3 2 2500 1.5 16 0 "$base-2-muito-ruim.jpg"
# nível 3 "xerox de fax": preto e branco com limiar, baixa resolução, inclinada 7°, pontos, JPEG 20
Nivel 0.75 7 @(235, 235, 235) 0.9 0.05 1 1 1200 1.25 20 195 "$base-3-xerox.jpg"
