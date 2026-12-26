<#
  InvLib podpis — подписва изданието с ключа на Certum от компютъра на автора.
  ==========================================================================
  GitHub сглобява изданието (.github/workflows/podpisano-izdanie.yml) и на три
  кръга дава файлове за подпис. Този скрипт ги тегли, подписва ги с ключа в
  SimplySign и ги връща; GitHub ги проверява и чак тогава публикува. На този
  компютър не се сглобява и не се изпълнява нищо от изтегленото.

  Първи път (настройка):   podpishi.ps1 -Nastroyka
  При всяко издание:       пряк път „InvLib podpis“ на работния плот
                           (преди това — вход в SimplySign Desktop)

  -RunId и -Proba се ползват само от автоматичната проба в GitHub, със
  самоиздаден сертификат.

  Файлът е за Windows PowerShell 5.1 и затова е с BOM. Български кавички — само
  в низове с единични кавички (PowerShell ги приема за двойни).
#>
param(
  [switch]$Nastroyka,
  [long]$RunId = 0,
  [string]$Proba = ''
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = 'plam4o4o-source/yavorec-katalog'
$Workflow = '.github/workflows/podpisano-izdanie.yml'
$Thumb = 'F38C93F6DFC01273A695D38B0F4FA25EA7584C3A'
$TimeServer = 'http://time.certum.pl'
$Home2 = Join-Path $env:LOCALAPPDATA 'InvLib-podpis'
# signtool.exe на Microsoft — от официалния им пакет в nuget.org, точно тази версия.
$SdkVersion = '10.0.26100.7705'
$SdkSha256 = '48a81375752f9f1ff56a34062084b426bfe412a5a8072e1c99b6a4be0e774841'
$SignTool = Join-Path $Home2 'signtool\signtool.exe'
if ($Proba) { $Thumb = $Proba }

function Fail([string]$Text) { throw $Text }

function Find-Gh {
  $c = Get-Command gh.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @("$env:ProgramFiles\GitHub CLI\gh.exe", "$env:LOCALAPPDATA\Programs\GitHub CLI\gh.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

# Пуска програма, без редовете ѝ в stderr да спират скрипта (PowerShell 5.1).
function Invoke-Native([string]$Exe, [string[]]$Arguments) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { & $Exe @Arguments } finally { $ErrorActionPreference = $old }
}

function Get-Json([string]$Path) {
  for ($i = 1; $i -le 4; $i++) {
    $out = Invoke-Native $script:Gh @('api', $Path)
    if ($LASTEXITCODE -eq 0) { return (($out -join "`n") | ConvertFrom-Json) }
    if ($i -lt 4) { Start-Sleep -Seconds (5 * $i) }
  }
  Fail 'GitHub не отговаря. Проверете интернет връзката и опитайте пак.'
}

function Get-SigningCert {
  Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object { $_.Thumbprint -eq $Thumb } | Select-Object -First 1
}

function Wait-SigningCert {
  while (-not (Get-SigningCert)) {
    if ($Proba) { Fail 'Няма го сертификата за пробата.' }
    Write-Host ''
    Write-Host 'Сертификатът на Certum не се вижда.' -ForegroundColor Yellow
    Write-Host 'Влезте в SimplySign Desktop с имейла си и кода от телефона.'
    Read-Host 'После натиснете Enter' | Out-Null
  }
}

function Invoke-Sign([string[]]$Files) {
  $a = @('sign', '/q', '/sha1', $Thumb, '/fd', 'SHA256', '/tr', $TimeServer, '/td', 'SHA256', '/d', 'InvLib', '/du', 'https://invlib.com') + $Files
  for ($i = 1; $i -le 3; $i++) {
    Invoke-Native $SignTool $a | Out-Host
    if ($LASTEXITCODE -eq 0) { break }
    if ($i -eq 3) { Fail 'Подписването не стана. Проверете дали SimplySign Desktop още е влязъл в профила и опитайте пак.' }
    Write-Host ('Опит {0} не успя, пробвам пак...' -f $i) -ForegroundColor Yellow
    Start-Sleep -Seconds (10 * $i)
  }
  foreach ($f in $Files) {
    $s = Get-AuthenticodeSignature -LiteralPath $f
    if ("$($s.Status)" -ne 'Valid') { Fail ('{0}: подписът не е валиден ({1})' -f (Split-Path $f -Leaf), $s.StatusMessage) }
    if ($s.SignerCertificate.Thumbprint -ne $Thumb) { Fail ('{0}: подписан с друг сертификат' -f (Split-Path $f -Leaf)) }
    if (-not $s.TimeStamperCertificate) { Fail ('{0}: няма времеви печат' -f (Split-Path $f -Leaf)) }
  }
}

# Само подписът на файла (GitHub има самия файл): контролната сума, указателят
# към подписа и подписът — както го чете rebuild() в scripts/certum-stage.js.
function Save-Signature([string]$File, [string]$Target) {
  $in = [IO.File]::OpenRead($File)
  try {
    $r = New-Object IO.BinaryReader($in)
    $in.Position = 0x3c
    $opt = $r.ReadUInt32() + 24
    $in.Position = $opt
    $dirs = if ($r.ReadUInt16() -eq 0x20b) { 112 } else { 96 }
    $in.Position = $opt + 64
    $sum = $r.ReadBytes(4)
    $in.Position = $opt + $dirs + 32
    $at = $r.ReadUInt32()
    $size = $r.ReadUInt32()
    if (-not $at -or -not $size -or ($at + $size) -ne $in.Length) { Fail ('{0}: подписът не е в края на файла' -f (Split-Path $File -Leaf)) }
    $in.Position = $at
    $sig = $r.ReadBytes($size)
    $out = [IO.File]::Create($Target)
    try {
      $w = New-Object IO.BinaryWriter($out)
      $w.Write([byte[]]$sum); $w.Write([uint32]$at); $w.Write([uint32]$size); $w.Write([byte[]]$sig)
      $w.Flush()
    } finally { $out.Dispose() }
  } finally { $in.Dispose() }
}

function New-WorkDir([string]$Name) {
  $d = Join-Path $Home2 $Name
  if (Test-Path $d) { Remove-Item -Recurse -Force $d }
  New-Item $d -ItemType Directory -Force | Out-Null
  return $d
}

function Install-SignTool {
  if ((Test-Path $SignTool) -and (Get-AuthenticodeSignature $SignTool).Status -eq 'Valid') { return }
  Write-Host 'Тегля signtool на Microsoft (около 22 MB)...'
  $work = New-WorkDir 'svalyane'
  $pkg = Join-Path $work 'sdk.zip'
  Invoke-WebRequest -UseBasicParsing -OutFile $pkg -Uri ('https://api.nuget.org/v3-flatcontainer/microsoft.windows.sdk.buildtools/{0}/microsoft.windows.sdk.buildtools.{0}.nupkg' -f $SdkVersion)
  if ((Get-FileHash $pkg -Algorithm SHA256).Hash -ne $SdkSha256) { Fail 'Изтегленият пакет на Microsoft не е очакваният. Нищо не е инсталирано.' }
  $target = New-WorkDir 'signtool'
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [IO.Compression.ZipFile]::OpenRead($pkg)
  try {
    foreach ($e in $z.Entries) {
      if ($e.FullName -match '^bin/[0-9.]+/x64/([A-Za-z0-9._-]+)$') {
        $n = $Matches[1]
        if ($n -match '^(signtool\.exe|mssign32\.dll|wintrust\.dll|appxsip\.dll|appxpackaging\.dll|opcservices\.dll|Microsoft\.Windows\.Build\.)') {
          [IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $target $n), $true)
        }
      }
    }
  } finally { $z.Dispose() }
  Remove-Item -Recurse -Force $work
  $s = Get-AuthenticodeSignature $SignTool
  if ("$($s.Status)" -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { Fail 'signtool.exe не е подписан от Microsoft.' }
}

function Install-All {
  New-Item $Home2 -ItemType Directory -Force | Out-Null
  $me = Join-Path $Home2 'podpishi.ps1'
  if ($PSCommandPath -ne $me) { Copy-Item $PSCommandPath $me -Force }

  Write-Host '1/4  Програмата на GitHub (gh)'
  $script:Gh = Find-Gh
  if (-not $script:Gh) {
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) { Fail 'Липсва winget. Инсталирайте GitHub CLI от https://cli.github.com и пуснете настройката пак.' }
    Invoke-Native 'winget.exe' @('install', '--id', 'GitHub.cli', '-e', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements') | Out-Host
    $script:Gh = Find-Gh
    if (-not $script:Gh) { Fail 'GitHub CLI не се инсталира. Вземете го от https://cli.github.com и пуснете настройката пак.' }
  }

  Write-Host '2/4  Вход в GitHub'
  Invoke-Native $script:Gh @('auth', 'status', '--hostname', 'github.com') | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'Ще се отвори браузърът. Въведете там кода, който ще се покаже тук.'
    Invoke-Native $script:Gh @('auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web') | Out-Host
    if ($LASTEXITCODE -ne 0) { Fail 'Входът в GitHub не стана.' }
  }
  $r = Get-Json "repos/$Repo"
  if (-not $Proba -and -not $r.permissions.push) { Fail 'Този профил в GitHub няма право да качва в хранилището на InvLib.' }

  Write-Host '3/4  signtool на Microsoft'
  Install-SignTool

  Write-Host '4/4  Пробен подпис'
  Wait-SigningCert
  $work = New-WorkDir 'proba'
  $dll = Join-Path $work 'proba.dll'
  Add-Type -TypeDefinition 'public class InvLibProba {}' -OutputAssembly $dll
  Invoke-Sign @($dll)
  $hex = [BitConverter]::ToString([IO.File]::ReadAllBytes($dll))
  if (-not $hex.Contains('2B-06-01-04-01-82-37-03-03-01')) { Fail 'Времевият печат не е от новия вид (RFC 3161).' }
  Remove-Item -Recurse -Force $work

  $desktop = [Environment]::GetFolderPath('Desktop')
  if ($desktop -and (Test-Path $desktop)) {
    $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'InvLib podpis.lnk'))
    $lnk.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $lnk.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $me
    $lnk.WorkingDirectory = $Home2
    $lnk.Save()
  }
  Write-Host ''
  Write-Host 'ГОТОВО. Пробният подпис е валиден.' -ForegroundColor Green
  Write-Host 'На работния плот има пряк път „InvLib podpis“. Пускайте го при издание.'
}

function Get-RunToSign {
  if ($RunId) { return (Get-Json "repos/$Repo/actions/runs/$RunId") }
  $file = Split-Path $Workflow -Leaf
  $told = $false
  for ($i = 0; $i -lt 120; $i++) {
    $list = Get-Json "repos/$Repo/actions/workflows/$file/runs?per_page=10"
    $r = @($list.workflow_runs | Where-Object { $_.status -ne 'completed' }) | Select-Object -First 1
    if ($r) { return $r }
    if (-not $told) { Write-Host 'Няма издание, което чака подпис. Чакам да бъде пуснато (до един час)...'; $told = $true }
    Start-Sleep -Seconds 30
  }
  Fail 'Няма издание, което чака подпис.'
}

function Invoke-Signing {
  $script:Gh = Find-Gh
  if (-not $script:Gh -or -not (Test-Path $SignTool)) { Fail 'Първо пуснете настройката: podpishi.ps1 -Nastroyka' }
  Wait-SigningCert

  $run = Get-RunToSign
  if (-not $Proba) {
    # Подписват се само файлове от нашия процес, пуснат ръчно върху main.
    if (($run.path -replace '@.*$', '') -ne $Workflow -or $run.head_branch -ne 'main' -or $run.event -ne 'workflow_dispatch' -or $run.head_repository.full_name -ne $Repo) {
      Fail 'Това изпълнение не е издание на InvLib от main. Нищо не е подписано.'
    }
    Write-Host ''
    Write-Host $run.display_title -ForegroundColor Cyan
    Write-Host ('Последна промяна: {0}' -f ($run.head_commit.message -split "`n")[0])
    Write-Host ('Пуснато от:       {0}' -f $run.triggering_actor.login)
    Write-Host ('Страница:         {0}' -f $run.html_url)
    $answer = Read-Host 'Да го подпиша ли? Напишете ДА'
    if ($answer.Trim() -notmatch '^(да|da)$') { Fail 'Отказано. Нищо не е подписано.' }
  }
  $id = $run.id
  $attempt = $run.run_attempt
  $tag = "podpis-$id-$attempt"
  $titles = @('', 'приставките на инсталатора', 'файловете на програмата', 'инсталатора')

  foreach ($krag in 1..3) {
    $name = "za-podpis-$attempt-$krag"
    Write-Host ''
    Write-Host ('Кръг {0} от 3: {1}. Чакам GitHub...' -f $krag, $titles[$krag])
    $artifact = $null
    for ($i = 0; $i -lt 360 -and -not $artifact; $i++) {
      $artifact = @((Get-Json "repos/$Repo/actions/runs/$id/artifacts?per_page=100").artifacts | Where-Object { $_.name -eq $name }) | Select-Object -First 1
      if (-not $artifact) {
        $now = Get-Json "repos/$Repo/actions/runs/$id"
        if ($now.status -eq 'completed') { Fail ('Изпълнението в GitHub приключи преди кръг {0} ({1}). Вижте {2}' -f $krag, $now.conclusion, $now.html_url) }
        Start-Sleep -Seconds 10
      }
    }
    if (-not $artifact) { Fail 'GitHub не даде файловете навреме.' }

    $dir = New-WorkDir "krag-$krag"
    for ($i = 1; $i -le 3; $i++) {
      Invoke-Native $script:Gh @('run', 'download', "$id", '--repo', $Repo, '--name', $name, '--dir', $dir) | Out-Host
      if ($LASTEXITCODE -eq 0) { break }
      if ($i -eq 3) { Fail 'Файловете не се изтеглиха.' }
      $dir = New-WorkDir "krag-$krag"
      Start-Sleep -Seconds 10
    }
    $files = @(Get-ChildItem $dir -Recurse -File)
    # Приставките са около 53: пакетът на NSIS носи всеки вариант (x86, amd64, ansi).
    if (-not $files.Count -or $files.Count -gt 100) { Fail ('Неочакван брой файлове: {0}' -f $files.Count) }
    foreach ($f in $files) {
      # Името носи началото на SHA-256 на файла (scripts/sign-hook.js, stageName).
      if ($f.Name -notmatch '^(?:([0-9a-f]{16})__)?[A-Za-z0-9._-]+\.(exe|dll|node)$') { Fail ('Неочакван файл: {0}' -f $f.Name) }
      if ($Matches[1] -and -not (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLower().StartsWith($Matches[1])) { Fail ('Повреден файл: {0}' -f $f.Name) }
      Write-Host ('  {0}' -f ($f.Name -replace '^[0-9a-f]{16}__', ''))
    }
    Invoke-Sign @($files | ForEach-Object { $_.FullName })

    $zip = Join-Path $Home2 "podpis-$krag.zip"
    if (Test-Path $zip) { Remove-Item -Force $zip }
    $back = New-WorkDir "podpisi-$krag"
    foreach ($f in $files) { Save-Signature $f.FullName (Join-Path $back ($f.Name + '.podpis')) }
    Compress-Archive -Path (Join-Path $back '*') -DestinationPath $zip
    for ($i = 1; $i -le 4; $i++) {
      Invoke-Native $script:Gh @('release', 'upload', $tag, $zip, '--repo', $Repo, '--clobber') | Out-Host
      if ($LASTEXITCODE -eq 0) { break }
      if ($i -eq 4) { Fail 'Подписаните файлове не се качиха.' }
      Start-Sleep -Seconds (5 * $i)
    }
    Remove-Item -Recurse -Force $dir, $back
    Remove-Item -Force $zip
    Write-Host ('  Подписани и върнати: {0}' -f $files.Count) -ForegroundColor Green
  }

  Write-Host ''
  Write-Host 'Всичко е подписано. От вас повече нищо не се иска.' -ForegroundColor Green
  if ($Proba) { return }
  Write-Host 'GitHub прави последната проверка...'
  for ($i = 0; $i -lt 120; $i++) {
    $now = Get-Json "repos/$Repo/actions/runs/$id"
    if ($now.status -eq 'completed') {
      if ($now.conclusion -eq 'success') { Write-Host ('УСПЕШНО: {0}' -f $now.html_url) -ForegroundColor Green; return }
      Fail ('GitHub отказа изданието ({0}): {1}' -f $now.conclusion, $now.html_url)
    }
    Start-Sleep -Seconds 15
  }
  Write-Host ('Още не е приключило. Вижте {0}' -f $run.html_url)
}

$code = 0
try {
  if ($Nastroyka) { Install-All } else { Invoke-Signing }
} catch {
  Write-Host ''
  Write-Host ('СПРЯНО: {0}' -f $_.Exception.Message) -ForegroundColor Red
  $code = 1
}
if (-not $Proba) { Write-Host ''; Read-Host 'Натиснете Enter за край' | Out-Null }
exit $code
