# Renders the app icons (barbell on the theme background) with System.Drawing.
# Run from the repo root:  powershell -ExecutionPolicy Bypass -File tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\icons'
New-Item -ItemType Directory -Force $out | Out-Null

function New-Icon([int]$size, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(255, 17, 20, 24))

  $blue = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 90, 169, 255))
  $light = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 232, 234, 237))
  $u = $size / 32.0
  $cy = $size / 2.0

  # bar
  $g.FillRectangle($light, [float](5 * $u), [float]($cy - 0.75 * $u), [float](22 * $u), [float](1.5 * $u))
  # plates (big, small) on each side
  foreach ($side in @(-1, 1)) {
    $x1 = $cy + $side * 7.5 * $u
    $x2 = $cy + $side * 10.5 * $u
    $g.FillRectangle($blue, [float]($x1 - 1.25 * $u), [float]($cy - 7 * $u), [float](2.5 * $u), [float](14 * $u))
    $g.FillRectangle($blue, [float]($x2 - 1 * $u), [float]($cy - 4.5 * $u), [float](2 * $u), [float](9 * $u))
  }

  $path = Join-Path $out $name
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Output "wrote $path"
}

New-Icon 192 'icon-192.png'
New-Icon 512 'icon-512.png'
New-Icon 180 'apple-touch-icon.png'
