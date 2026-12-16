$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$sourceDir = Join-Path $PSScriptRoot 'transparent'
$outputDir = Join-Path $PSScriptRoot 'web'
$scale = 4
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

Get-ChildItem -LiteralPath $sourceDir -Filter '*.png' -File | ForEach-Object {
  $outputPath = Join-Path $outputDir $_.Name
  if ($_.Name -eq 'wiki-diamond.png') {
    Copy-Item -LiteralPath $_.FullName -Destination $outputPath -Force
    return
  }

  $source = [System.Drawing.Bitmap]::new($_.FullName)
  $width = $source.Width * $scale
  $height = $source.Height * $scale
  $output = [System.Drawing.Bitmap]::new(
    $width,
    $height,
    [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
  )
  $output.SetResolution(384, 384)

  $graphics = [System.Drawing.Graphics]::FromImage($output)
  $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $sourceRect = [System.Drawing.Rectangle]::new(0, 0, $source.Width, $source.Height)
  $targetRect = [System.Drawing.Rectangle]::new(0, 0, $width, $height)
  $graphics.DrawImage($source, $targetRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
  $output.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)

  $graphics.Dispose()
  $output.Dispose()
  $source.Dispose()
}
