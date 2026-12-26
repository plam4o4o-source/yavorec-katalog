<#
  ЕДИН КРЪГ ПОДПИС С КЛЮЧА НА CERTUM — изпълнява се от GitHub
  (.github/workflows/podpisano-izdanie.yml), след като неподписаните файлове са
  качени като артефакт. Чака scripts/podpishi.ps1 от компютъра на автора да ги
  върне и ги приема само ако:
    1) са същите файлове плюс подпис (scripts/certum-stage.js check);
    2) подписът е валиден, от НАШИЯ сертификат и с времеви печат.
  -Krag      1 приставки, 2 файлове на програмата, 3 инсталатор
  Среда: GH_TOKEN, GITHUB_REPOSITORY, PODPIS_RELEASE_ID, PODPIS_THUMB
#>
param(
  [Parameter(Mandatory = $true)][ValidateRange(1, 3)][int]$Krag,
  [Parameter(Mandatory = $true)][string]$Unsigned,
  [Parameter(Mandatory = $true)][string]$Signed,
  [int]$Seconds = 3600
)
$ErrorActionPreference = 'Stop'
$names = @(Get-ChildItem $Unsigned -File | ForEach-Object Name)
Write-Host ('::notice::Подпис, кръг {0} от 3: чакат {1} файла. Влезте в SimplySign Desktop и пуснете „InvLib podpis“.' -f $Krag, $names.Count)

$zip = Join-Path $env:RUNNER_TEMP "podpis-$Krag.zip"
$back = Join-Path $env:RUNNER_TEMP "podpis-$Krag"
if (Test-Path $back) { Remove-Item -Recurse -Force $back }
node scripts/certum-stage.js wait $env:PODPIS_RELEASE_ID "podpis-$Krag.zip" $zip $Seconds
if ($LASTEXITCODE -ne 0) { exit 1 }
Expand-Archive -Path $zip -DestinationPath $back
node scripts/certum-stage.js check $Unsigned $back $Signed
if ($LASTEXITCODE -ne 0) { exit 1 }

$bad = foreach ($f in Get-ChildItem $Signed -File) {
  $s = Get-AuthenticodeSignature $f.FullName
  $thumb = if ($s.SignerCertificate) { $s.SignerCertificate.Thumbprint } else { '' }
  if ("$($s.Status)" -ne 'Valid') { '{0}: {1}' -f $f.Name, $s.StatusMessage }
  elseif ($thumb -ne $env:PODPIS_THUMB) { '{0}: подписан с друг сертификат ({1})' -f $f.Name, $thumb }
  elseif (-not $s.TimeStamperCertificate) { '{0}: няма времеви печат' -f $f.Name }
  else { Write-Host ('подписан   {0}' -f $f.Name) }
}
if ($bad) { Write-Host "::error::$(@($bad) -join '; ')"; exit 1 }
exit 0
