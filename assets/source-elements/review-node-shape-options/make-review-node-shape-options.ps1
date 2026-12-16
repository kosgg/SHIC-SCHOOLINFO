$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$outDir = $PSScriptRoot
New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$navy = [System.Drawing.Color]::FromArgb(23, 17, 142)
$gold = [System.Drawing.Color]::FromArgb(253, 213, 4)
$mint = [System.Drawing.Color]::FromArgb(170, 241, 251)
$white = [System.Drawing.Color]::White
$muted = [System.Drawing.Color]::FromArgb(210, 216, 245)

function New-Brush($color) { [System.Drawing.SolidBrush]::new($color) }
function New-Pen($color, [single]$width) {
  $p = [System.Drawing.Pen]::new($color, $width)
  $p.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $p.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $p.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  return $p
}

function New-StarPoints([single]$cx, [single]$cy, [single]$outer, [single]$inner) {
  $points = [System.Collections.Generic.List[System.Drawing.PointF]]::new()
  for ($i = 0; $i -lt 10; $i++) {
    $r = if (($i % 2) -eq 0) { $outer } else { $inner }
    $angle = (-90 + 36 * $i) * [Math]::PI / 180
    $points.Add([System.Drawing.PointF]::new([single]($cx + [Math]::Cos($angle) * $r), [single]($cy + [Math]::Sin($angle) * $r)))
  }
  return ,$points.ToArray()
}

function Draw-NodeShape($g, [string]$key) {
  $navyPen = New-Pen $navy 3
  $goldPen = New-Pen $gold 3
  $mintPen = New-Pen $mint 2.2
  $yellow = New-Brush $gold
  $blue = New-Brush $navy
  $light = New-Brush $mint
  $whiteBrush = New-Brush $white

  if ($key -eq 'speech-bubble') {
    $shape = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $shape.StartFigure()
    $shape.AddLine(55, 28, 308, 28)
    $shape.AddBezier(308, 28, 325, 28, 334, 40, 334, 57)
    $shape.AddLine(334, 57, 334, 139)
    $shape.AddBezier(334, 139, 334, 158, 321, 171, 303, 171)
    $shape.AddLine(303, 171, 199, 171)
    $shape.AddLine(199, 171, 135, 211)
    $shape.AddLine(135, 211, 147, 171)
    $shape.AddLine(147, 171, 59, 171)
    $shape.AddBezier(59, 171, 41, 171, 29, 158, 29, 139)
    $shape.AddLine(29, 139, 29, 57)
    $shape.AddBezier(29, 57, 29, 40, 39, 28, 55, 28)
    $shape.CloseFigure()
    $g.FillPath($yellow, $shape)
    $g.DrawPath($navyPen, $shape)
    # Quote motif at the upper center; the node title stays available to HTML text.
    $g.FillEllipse($blue, 166, 51, 11, 11)
    $g.FillEllipse($blue, 184, 51, 11, 11)
    $g.DrawLine($navyPen, 171, 61, 166, 70)
    $g.DrawLine($navyPen, 189, 61, 184, 70)
    $star = New-StarPoints 207 58 10 4.3
    $g.FillPolygon($light, $star)
    $g.DrawPolygon($navyPen, $star)
    $shape.Dispose()
  }

  if ($key -eq 'memo-card') {
    $shape = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $shape.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(59, 27), [System.Drawing.PointF]::new(270, 27),
      [System.Drawing.PointF]::new(334, 88), [System.Drawing.PointF]::new(334, 166),
      [System.Drawing.PointF]::new(305, 197), [System.Drawing.PointF]::new(57, 197),
      [System.Drawing.PointF]::new(29, 168), [System.Drawing.PointF]::new(29, 56)
    ))
    $g.FillPath($light, $shape)
    $g.DrawPath($goldPen, $shape)
    $fold = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $fold.AddPolygon([System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(270, 27), [System.Drawing.PointF]::new(270, 88),
      [System.Drawing.PointF]::new(334, 88)
    ))
    $g.FillPath($yellow, $fold)
    $g.DrawPath($navyPen, $fold)
    # A compact pencil and three writing strokes.
    $g.DrawLine($navyPen, 171, 46, 196, 71)
    $g.DrawLine($goldPen, 165, 51, 190, 76)
    $g.DrawLine($navyPen, 165, 51, 171, 46)
    $g.DrawLine($navyPen, 190, 76, 196, 71)
    $g.FillPolygon($blue, [System.Drawing.PointF[]]@(
      [System.Drawing.PointF]::new(165, 51), [System.Drawing.PointF]::new(162, 60),
      [System.Drawing.PointF]::new(171, 57)
    ))
    $g.DrawLine($navyPen, 151, 86, 212, 86)
    $g.DrawLine($navyPen, 151, 95, 202, 95)
    $shape.Dispose(); $fold.Dispose()
  }

  if ($key -eq 'open-book') {
    $left = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $left.StartFigure()
    $left.AddBezier(31, 48, 81, 28, 137, 30, 181, 55)
    $left.AddLine(181, 55, 181, 202)
    $left.AddBezier(181, 202, 137, 171, 91, 160, 49, 176)
    $left.CloseFigure()
    $right = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $right.StartFigure()
    $right.AddBezier(181, 55, 225, 30, 281, 28, 332, 48)
    $right.AddLine(332, 48, 314, 176)
    $right.AddBezier(314, 176, 270, 160, 226, 171, 181, 202)
    $right.CloseFigure()
    $g.FillPath($yellow, $left); $g.DrawPath($navyPen, $left)
    $g.FillPath($yellow, $right); $g.DrawPath($navyPen, $right)
    $g.DrawLine($navyPen, 181, 55, 181, 202)
    $g.DrawBezier($mintPen, 53, 65, 94, 54, 133, 57, 163, 73)
    $g.DrawBezier($mintPen, 53, 79, 94, 68, 133, 71, 163, 87)
    $g.DrawBezier($mintPen, 199, 73, 229, 57, 270, 54, 310, 65)
    $g.DrawBezier($mintPen, 199, 87, 229, 71, 270, 68, 308, 79)
    $spark = New-StarPoints 181 39 8 3.5
    $g.FillPolygon($whiteBrush, $spark)
    $g.DrawPolygon($navyPen, $spark)
    $left.Dispose(); $right.Dispose()
  }

  $navyPen.Dispose(); $goldPen.Dispose(); $mintPen.Dispose()
  $yellow.Dispose(); $blue.Dispose(); $light.Dispose(); $whiteBrush.Dispose()
}

function Draw-Node($g, [string]$key, [single]$x, [single]$y, [single]$scale, [bool]$withTitle) {
  $state = $g.Save()
  $g.TranslateTransform($x, $y)
  $g.ScaleTransform($scale, $scale)
  Draw-NodeShape $g $key
  if ($withTitle) {
    $font = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 22, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $brush = New-Brush $navy
    $format = [System.Drawing.StringFormat]::new()
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $g.DrawString('위키 후기', $font, $brush, [System.Drawing.RectangleF]::new(42, 101, 279, 45), $format)
    $format.Dispose(); $brush.Dispose(); $font.Dispose()
  }
  $g.Restore($state)
}

$options = @(
  @{ File = '01-speech-bubble'; Key = 'speech-bubble'; Label = '01  말풍선형'; Note = '학생의 의견과 반응을 강조' },
  @{ File = '02-memo-card'; Key = 'memo-card'; Label = '02  메모형'; Note = '짧게 기록하는 후기 경험' },
  @{ File = '03-open-book'; Key = 'open-book'; Label = '03  펼친 책형'; Note = '위키의 기록과 경험을 연결' }
)

# Save scalable vector sources and 2x transparent PNGs for use as node artwork.
$svg = @{
  'speech-bubble' = @'
<path d="M55 28H308C325 28 334 40 334 57V139C334 158 321 171 303 171H199L135 211L147 171H59C41 171 29 158 29 139V57C29 40 39 28 55 28Z" fill="#FDD504" stroke="#17118E" stroke-width="3" stroke-linejoin="round"/>
<circle cx="171.5" cy="56.5" r="5.5" fill="#17118E"/><circle cx="189.5" cy="56.5" r="5.5" fill="#17118E"/>
<path d="M171 62L166 70M189 62L184 70" fill="none" stroke="#17118E" stroke-width="3" stroke-linecap="round"/>
<path d="M207 48L210 55L218 56L212 61L214 69L207 65L200 69L202 61L196 56L204 55Z" fill="#AAF1FB" stroke="#17118E" stroke-width="2" stroke-linejoin="round"/>
'@
  'memo-card' = @'
<path d="M59 27H270L334 88V166L305 197H57L29 168V56Z" fill="#AAF1FB" stroke="#FDD504" stroke-width="3" stroke-linejoin="round"/>
<path d="M270 27V88H334Z" fill="#FDD504" stroke="#17118E" stroke-width="3" stroke-linejoin="round"/>
<path d="M165 51L171 46L196 71L190 76Z" fill="#FDD504" stroke="#17118E" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M165 51L162 60L171 57Z" fill="#17118E"/>
<path d="M151 86H212M151 95H202" fill="none" stroke="#17118E" stroke-width="2.5" stroke-linecap="round"/>
'@
  'open-book' = @'
<path d="M31 48C81 28 137 30 181 55V202C137 171 91 160 49 176Z" fill="#FDD504" stroke="#17118E" stroke-width="3" stroke-linejoin="round"/>
<path d="M181 55C225 30 281 28 332 48L314 176C270 160 226 171 181 202Z" fill="#FDD504" stroke="#17118E" stroke-width="3" stroke-linejoin="round"/>
<path d="M181 55V202M53 65C94 54 133 57 163 73M53 79C94 68 133 71 163 87M199 73C229 57 270 54 310 65M199 87C229 71 270 68 308 79" fill="none" stroke="#AAF1FB" stroke-width="2.2" stroke-linecap="round"/>
<path d="M181 31L184 37L191 39L184 42L181 49L178 42L171 39L178 37Z" fill="#FFFFFF" stroke="#17118E" stroke-width="2" stroke-linejoin="round"/>
'@
}

foreach ($o in $options) {
  $svgBody = $svg[$o.Key]
  $svgText = "<svg xmlns=`"http://www.w3.org/2000/svg`" width=`"726`" height=`"470`" viewBox=`"0 0 363 235`">`n$svgBody`n</svg>"
  Set-Content -LiteralPath (Join-Path $outDir ($o.File + '.svg')) -Value $svgText -Encoding UTF8
  $image = [System.Drawing.Bitmap]::new(726, 470, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($image)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.ScaleTransform(2, 2)
  Draw-NodeShape $g $o.Key
  $g.Dispose()
  $image.Save((Join-Path $outDir ($o.File + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
  $image.Dispose()
}

# A labeled comparison board, with title text shown only for preview.
$sheet = [System.Drawing.Bitmap]::new(1600, 700, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear($navy)
$whiteBrush = New-Brush $white; $mutedBrush = New-Brush $muted; $goldBrush = New-Brush $gold
$titleFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 34, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$subtitleFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 18, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$labelFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 23, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$noteFont = [System.Drawing.Font]::new([System.Drawing.FontFamily]::new('Noto Sans KR'), 16, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$center = [System.Drawing.StringFormat]::new(); $center.Alignment = [System.Drawing.StringAlignment]::Center; $center.LineAlignment = [System.Drawing.StringAlignment]::Center
$g.DrawString('위키 후기 노드 형태 후보', $titleFont, $whiteBrush, 64, 40)
$g.DrawString('후기 영역에 어울리도록 노드 외곽과 상징을 함께 바꾼 세 가지 안입니다.', $subtitleFont, $mutedBrush, 66, 95)
$positions = @(64, 618, 1172)
for ($i = 0; $i -lt $options.Count; $i++) {
  $o = $options[$i]; $x = $positions[$i]
  Draw-Node $g $o.Key $x 160 1 $true
  $g.DrawString($o.Label, $labelFont, $goldBrush, [System.Drawing.RectangleF]::new($x, 406, 363, 40), $center)
  $g.DrawString($o.Note, $noteFont, $mutedBrush, [System.Drawing.RectangleF]::new($x - 12, 452, 387, 42), $center)
}
$g.DrawString('개별 PNG·SVG에는 제목을 넣지 않아 웹에서 노드 제목을 텍스트로 표시할 수 있습니다.', $subtitleFont, $mutedBrush, [System.Drawing.RectangleF]::new(70, 610, 1460, 34), $center)
$sheet.Save((Join-Path $outDir 'review-node-shape-candidates.png'), [System.Drawing.Imaging.ImageFormat]::Png)

$center.Dispose(); $whiteBrush.Dispose(); $mutedBrush.Dispose(); $goldBrush.Dispose()
$titleFont.Dispose(); $subtitleFont.Dispose(); $labelFont.Dispose(); $noteFont.Dispose(); $g.Dispose(); $sheet.Dispose()

# Smaller inline preview for quick review in chat.
$source = [System.Drawing.Image]::FromFile((Join-Path $outDir 'review-node-shape-candidates.png'))
$small = [System.Drawing.Bitmap]::new(1100, 481)
$smallGraphics = [System.Drawing.Graphics]::FromImage($small)
$smallGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$smallGraphics.DrawImage($source, 0, 0, 1100, 481)
$small.Save((Join-Path $outDir 'review-node-shape-candidates-preview.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$smallGraphics.Dispose(); $small.Dispose(); $source.Dispose()
