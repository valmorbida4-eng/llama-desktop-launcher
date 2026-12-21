param([string]$Pasta, [double]$Fator = 2.5)
Add-Type -AssemblyName System.Drawing
Get-ChildItem $Pasta -Filter 'nota-transporte-?-*.jpg' | ForEach-Object {
  $src = [System.Drawing.Image]::FromFile($_.FullName); $w = [int]($src.Width * $Fator); $h = [int]($src.Height * $Fator)
  $bmp = New-Object System.Drawing.Bitmap $w, $h; $g = [System.Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($src, 0, 0, $w, $h); $g.Dispose(); $src.Dispose()
  $out = Join-Path $Pasta ($_.BaseName + '-ampliada.png'); $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  "{0}: {1}x{2}" -f (Split-Path $out -Leaf), $w, $h }
