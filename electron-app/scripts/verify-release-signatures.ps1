<#
  ПРОВЕРКА НА ПОДПИСА НА ИЗДАНИЕТО ФАЙЛ ПО ФАЙЛ (v2.4.96).
  ====================================================================
  Smart App Control в Windows 11 проверява поотделно всеки изпълним файл, който
  Windows зарежда: инсталатора, приставките (DLL), които той разархивира в
  %TEMP%, деинсталатора, самата програма, DLL файловете ѝ и модула на базата
  (.node). Затова тук се разархивира и самият инсталатор (с 7-Zip, който е на
  машините на GitHub Actions), и пакетът на програмата в него.

  -Dist       папката с готовия инсталатор (dist)
  -NotesFile  описанието на изданието — към него се добавя ред „Цифров подпис“
  -Thumbprint всеки файл освен тези на Microsoft трябва да е от този сертификат
  -Require    всеки файл трябва да е валидно подписан, иначе изход 1
  Ползва се от release-electron.yml, podpisano-izdanie.yml и пробите им.
#>
param(
  [Parameter(Mandatory = $true)][string]$Dist,
  [string]$NotesFile,
  [string]$Thumbprint,
  [switch]$Require
)
$ErrorActionPreference = 'Stop'
$sevenZip = 'C:\Program Files\7-Zip\7z.exe'
$exe = Get-ChildItem (Join-Path $Dist '*.exe') | Select-Object -First 1
if (-not $exe) { Write-Host "::error::Няма инсталатор в $Dist"; exit 1 }

$x = Join-Path $env:RUNNER_TEMP 'podpis'
if (Test-Path $x) { Remove-Item -Recurse -Force $x }
& $sevenZip x -y "-o$x\installer" $exe.FullName | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host '::error::Инсталаторът не се разархивира.'; exit 1 }
$payload = Join-Path $x 'installer\$PLUGINSDIR\app-64.7z'
& $sevenZip x -y "-o$x\app" $payload | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host '::error::Пакетът на програмата не се разархивира.'; exit 1 }
Remove-Item $payload
Copy-Item $exe.FullName (Join-Path $x 'installer')

$files = Get-ChildItem $x -Recurse -File | Where-Object { $_.Extension -in '.exe', '.dll', '.node' }
$rows = foreach ($f in $files) {
  $sig = Get-AuthenticodeSignature $f.FullName
  [pscustomobject]@{
    Status = "$($sig.Status)"
    Signer = if ($sig.SignerCertificate) { $sig.SignerCertificate.GetNameInfo('SimpleName', $false) } else { '' }
    Thumb  = if ($sig.SignerCertificate) { $sig.SignerCertificate.Thumbprint } else { '' }
    File   = $f.FullName.Substring($x.Length + 1)
  }
}
$rows | Sort-Object File | Format-Table Status, Signer, File -AutoSize | Out-String -Width 220 | Write-Host

# Задължителните части — ако някоя липсва, проверката е минала по грешно място.
foreach ($must in 'installer\$R0\Uninstall InvLib.exe', 'app\InvLib.exe', 'app\resources\elevate.exe',
                  'app\resources\app.asar.unpacked\node_modules\better-sqlite3\build\Release\better_sqlite3.node') {
  if (-not ($rows | Where-Object { $_.File -eq $must })) { Write-Host "::error::Липсва $must"; exit 1 }
}
# Двата излишни модула (тестов и копие в bin\) не влизат в пакета от v2.4.96.
$stray = @($rows | Where-Object { $_.File -match 'test_extension\.node$|\\better-sqlite3\\bin\\' })
if ($stray.Count) { Write-Host "::error::В пакета има излишни модули: $(($stray | ForEach-Object File) -join ', ')"; exit 1 }

$bad = @($rows | Where-Object { $_.Status -ne 'Valid' -or ($Thumbprint -and $_.Thumb -ne $Thumbprint -and $_.Signer -notmatch '^Microsoft ') })
$pub = ($rows | Where-Object { $_.File -like 'installer\InvLib-Setup*' } | Select-Object -First 1).Signer
# Шаблоните са в ЕДИНИЧНИ кавички и стойностите влизат с -f: PowerShell приема
# българските „ и “ за двойни кавички и в низ с двойни кавички те го прекъсват
# (първата проба на Windows падна точно на този ред).
$note = if ($bad.Count -eq 0) {
  '**Цифров подпис:** всички {0} изпълними файла (инсталатор, приставки, деинсталатор, програма, модул на базата) са подписани — издател „{1}“.' -f $rows.Count, $pub
} else {
  '**Цифров подпис:** {0} от {1} изпълними файла са подписани (без наша намеса — само тези на Microsoft). Неподписаното издание може да бъде блокирано от Smart App Control в Windows 11 — виж README-bibliotekar.md, „Цифров подпис и антивирусни програми“.' -f ($rows.Count - $bad.Count), $rows.Count
}
Write-Host $note
if ($NotesFile -and (Test-Path $NotesFile) -and (Get-Item $NotesFile).Length -gt 0) {
  Add-Content -Path $NotesFile -Value "`n$note" -Encoding utf8
}
if ($Require -and $bad.Count) {
  Write-Host "::error::Подписът е задължителен, но $($bad.Count) файла не са валидно подписани: $(($bad | ForEach-Object File) -join ', ')"
  exit 1
}
exit 0
