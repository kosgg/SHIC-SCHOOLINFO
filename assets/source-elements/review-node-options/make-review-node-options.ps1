$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$optionDir = $PSScriptRoot
$crownPath = Join-Path $PSScriptRoot '..\web\crown-node.png'
$crown = [System.Drawing.Bitmap]::new((Resolve-Path -LiteralPath $crownPath).Path)
$navy = [System.Drawing.Color]::FromArgb(23, 17, 142)
$gold = [System.Drawing.Color]::FromArgb(253, 213, 4)
$white = [System.Drawing.Color]::White
$muted = [System.Drawing.Color]::FromArgb(210, 216, 245)

function New-RoundedRectPath([single]$x, [single]$y, [single]$width, [single]$height, [single]$radius) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $diameter = $radius * 2
  $path.AddArc($x, $y, $diameter, $diameter, 180, 90)
  $path.AddLine($x + $radius, $y, $x + $width - $radius, $y)
  $path.AddArc($x + $width - $diameter, $y, $diameter, $diameter, 270, 90)
  $path.AddLine($x + $width, $y + $radius, $x + $width, $y + $height - $radius)
  $path.AddArc($x + $width - $diameter, $y + $height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddLine($x + $width - $radius, $y + $height, $x + $radius, $y + $height)
  $path.AddArc($x, $y + $height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Draw-OptionIcon($graphics, [string]$option) {
  $outline = [System.Drawing.Pen]::new($navy, 4)
  $thinOutline = [System.Drawing.Pen]::new($navy, 3)
  $whiteBrush = [System.Drawing.SolidBrush]::new($white)
  $goldBrush = [System.Drawing.SolidBrush]::new($gold)
  $navyBrush = [System.Drawing.SolidBrush]::new($navy)

  if ($option -eq 'bubble-star') {
    $bubble = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $bubble.StartFigure()
    $bubble.AddLine(164, 31, 206, 31)
    $bubble.AddArc(199, 31, 14, 14, 270, 90)
    $bubble.AddLine(213, 38, 213, 56)
    $bubble.AddArc(199, 49, 14, 14, 0, 90)
    $bubble.AddLine(206, 63, 180, 63)
    $bubble.AddLine(180, 63, 167, 75)
    $bubble.AddLine(167, 75, 170, 63)
    $bubble.AddLine(170, 63, 164, 63)
    $bubble.AddArc(157, 49, 14, 14, 90, 90)
    $bubble.AddLine(157, 56, 157, 38)
    $bubble.AddArc(157, 31, 14, 14, 180, 90)
    $bubble.CloseFigure()
    $graphics.FillPath($whiteBrush, $bubble)
    $graphics.DrawPath($outline, $bubble)
    $starPoints = [System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(188, 40), [System.Drawing.PointF]::new(191, 47),
      [System.Drawing.PointF]::new(199, 48), [System.Drawing.PointF]::new(193, 53),
      [System.Drawing.PointF]::new(195, 61), [System.Drawing.PointF]::new(188, 57),
      [System.Drawing.PointF]::new(181, 61), [System.Drawing.PointF]::new(183, 53),
      [System.Drawing.PointF]::new(177, 48), [System.Drawing.PointF]::new(185, 47)
    )
    $graphics.FillPolygon($goldBrush, $starPoints)
    $graphics.DrawPolygon($thinOutline, $starPoints)
    $bubble.Dispose()
  }

  if ($option -eq 'note-pencil') {
    $paper = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $paper.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(157, 29), [System.Drawing.PointF]::new(195, 29),
      [System.Drawing.PointF]::new(207, 41), [System.Drawing.PointF]::new(207, 78),
      [System.Drawing.PointF]::new(157, 78)
    ))
    $graphics.FillPath($whiteBrush, $paper)
    $graphics.DrawPath($outline, $paper)
    $fold = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $fold.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(195, 29), [System.Drawing.PointF]::new(195, 41),
      [System.Drawing.PointF]::new(207, 41)
    ))
    $graphics.FillPath([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(170, 241, 251)), $fold)
    $graphics.DrawPath($thinOutline, $fold)
    foreach ($y in @(49, 58, 67)) {
      $graphics.DrawLine($thinOutline, 165, $y, $(if ($y -eq 67) { 181 } else { 190 }), $y)
    }
    $pencil = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $pencil.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(190, 71), [System.Drawing.PointF]::new(209, 49),
      [System.Drawing.PointF]::new(216, 55), [System.Drawing.PointF]::new(197, 77),
      [System.Drawing.PointF]::new(184, 81)
    ))
    $graphics.FillPath($goldBrush, $pencil)
    $graphics.DrawPath($thinOutline, $pencil)
    $graphics.FillPolygon($navyBrush, [System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(184, 81), [System.Drawing.PointF]::new(187, 69),
      [System.Drawing.PointF]::new(197, 77)
    ))
    $paper.Dispose(); $fold.Dispose(); $pencil.Dispose()
  }

  if ($option -eq 'open-book') {
    $leftPage = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $leftPage.StartFigure()
    $leftPage.AddBezier(145, 39, 158, 33, 173, 34, 182, 41)
    $leftPage.AddLine(182, 41, 182, 77)
    $leftPage.AddBezier(182, 77, 171, 69, 157, 68, 145, 73)
    $leftPage.CloseFigure()
    $rightPage = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $rightPage.StartFigure()
    $rightPage.AddBezier(182, 41, 191, 34, 206, 33, 219, 39)
    $rightPage.AddLine(219, 39, 219, 73)
    $rightPage.AddBezier(219, 73, 207, 68, 193, 69, 182, 77)
    $rightPage.CloseFigure()
    $graphics.FillPath($whiteBrush, $leftPage); $graphics.DrawPath($outline, $leftPage)
    $graphics.FillPath($whiteBrush, $rightPage); $graphics.DrawPath($outline, $rightPage)
    $graphics.DrawLine($thinOutline, 182, 41, 182, 77)
    $graphics.DrawLine($thinOutline, 152, 49, 175, 50)
    $graphics.DrawLine($thinOutline, 152, 58, 175, 59)
    $graphics.DrawLine($thinOutline, 189, 50, 212, 49)
    $graphics.DrawLine($thinOutline, 189, 59, 212, 58)
    $spark = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $spark.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(181, 23), [System.Drawing.PointF]::new(184, 30),
      [System.Drawing.PointF]::new(191, 33), [System.Drawing.PointF]::new(184, 36),
      [System.Drawing.PointF]::new(181, 43), [System.Drawing.PointF]::new(178, 36),
      [System.Drawing.PointF]::new(171, 33), [System.Drawing.PointF]::new(178, 30)
    ))
    $graphics.FillPath($goldBrush, $spark); $graphics.DrawPath($thinOutline, $spark)
    $leftPage.Dispose(); $rightPage.Dispose(); $spark.Dispose()
  }

  $outline.Dispose(); $thinOutline.Dispose(); $whiteBrush.Dispose(); $goldBrush.Dispose(); $navyBrush.Dispose()
}

function Draw-Option($graphics, [string]$option, [single]$x, [single]$y, [single]$scale, [bool]$includeTitle) {
  $state = $graphics.Save()
  $graphics.TranslateTransform($x, $y)
  $graphics.ScaleTransform($scale, $scale)
  $graphics.DrawImage($crown, 0, 0, 363, 235)
  Draw-OptionIcon $graphics $option
  if ($includeTitle) {
    $font = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 22, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $brush = [System.Drawing.SolidBrush]::new($navy)
    $format = [System.Drawing.StringFormat]::new()
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $graphics.DrawString('위키 후기', $font, $brush, [System.Drawing.RectangleF]::new(25, 122, 313, 42), $format)
    $format.Dispose(); $brush.Dispose(); $font.Dispose()
  }
  $graphics.Restore($state)
}

$options = @(
  @{ File = '01-bubble-star.png'; Key = 'bubble-star'; Label = '01  말풍선 + 별'; Note = '의견과 반응을 떠올리는 안' },
  @{ File = '02-note-pencil.png'; Key = 'note-pencil'; Label = '02  메모 + 펜'; Note = '짧은 글쓰기 경험을 강조하는 안' },
  @{ File = '03-open-book.png'; Key = 'open-book'; Label = '03  펼친 책 + 별'; Note = '위키의 기록과 후기를 잇는 안' }
)

foreach ($option in $options) {
  $image = [System.Drawing.Bitmap]::new(726, 470, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($image)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  Draw-Option $graphics $option.Key 0 0 2 $false
  $image.Save((Join-Path $optionDir $option.File), [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $image.Dispose()
}

$sheet = [System.Drawing.Bitmap]::new(1600, 700, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetGraphics = [System.Drawing.Graphics]::FromImage($sheet)
$sheetGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$sheetGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$sheetGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$sheetGraphics.Clear($navy)

$titleFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 34, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$subtitleFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 18, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$labelFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 23, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$noteFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 16, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$titleBrush = [System.Drawing.SolidBrush]::new($white)
$subtitleBrush = [System.Drawing.SolidBrush]::new($muted)
$goldBrush = [System.Drawing.SolidBrush]::new($gold)
$whiteFormat = [System.Drawing.StringFormat]::new()
$whiteFormat.Alignment = [System.Drawing.StringAlignment]::Center
$whiteFormat.LineAlignment = [System.Drawing.StringAlignment]::Center
$sheetGraphics.DrawString('위키 후기 노드 이미지 후보', $titleFont, $titleBrush, 64, 40)
$sheetGraphics.DrawString('왕관형 노드 외곽은 유지하고, 후기 아이콘만 다르게 구성했어요.', $subtitleFont, $subtitleBrush, 66, 95)

$positions = @(64, 618, 1172)
for ($i = 0; $i -lt $options.Count; $i++) {
  $option = $options[$i]
  $x = $positions[$i]
  Draw-Option $sheetGraphics $option.Key $x 190 1 $true
  $sheetGraphics.DrawString($option.Label, $labelFont, $goldBrush, [System.Drawing.RectangleF]::new($x, 448, 363, 42), $whiteFormat)
  $sheetGraphics.DrawString($option.Note, $noteFont, $subtitleBrush, [System.Drawing.RectangleF]::new($x - 12, 492, 387, 50), $whiteFormat)
}
$footFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 15, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$sheetGraphics.DrawString('각 후보는 이미지로 따로 저장되어 있으며, 노드 제목은 웹에서 텍스트로 겹쳐 쓰도록 비워두었습니다.', $footFont, $subtitleBrush, [System.Drawing.RectangleF]::new(70, 610, 1460, 34), $whiteFormat)
$sheet.Save((Join-Path $optionDir 'review-node-candidates.png'), [System.Drawing.Imaging.ImageFormat]::Png)

$footFont.Dispose(); $whiteFormat.Dispose(); $titleFont.Dispose(); $subtitleFont.Dispose(); $labelFont.Dispose(); $noteFont.Dispose()
$titleBrush.Dispose(); $subtitleBrush.Dispose(); $goldBrush.Dispose(); $sheetGraphics.Dispose(); $sheet.Dispose(); $crown.Dispose()
