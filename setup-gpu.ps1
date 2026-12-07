# Makes Windows run the installed browsers on the fast graphics card (the same as Settings > System > Display > Graphics >
# the browser > High performance). A web page cannot do this itself. Needs no admin rights; restart the browser afterwards.
#   setup-gpu.bat           asks, then sets it
#   setup-gpu.bat check     only lists the browsers and their current setting
#   setup-gpu.bat undo      puts them back to "let Windows decide"
param([string]$Mode = '')

$key = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
$names = 'Google\Chrome\Application\chrome.exe', 'Microsoft\Edge\Application\msedge.exe', 'Mozilla Firefox\firefox.exe', 'BraveSoftware\Brave-Browser\Application\brave.exe'
$roots = $env:ProgramFiles, ${env:ProgramFiles(x86)}, "$env:LOCALAPPDATA\Programs", $env:LOCALAPPDATA
$found = foreach ($root in $roots) { foreach ($name in $names) { $p = Join-Path $root $name; if (Test-Path $p) { (Resolve-Path $p).Path } } }
$found = @($found | Sort-Object -Unique)
if (-not $found) { Write-Host 'No Chrome, Edge, Firefox or Brave found.'; exit 1 }

$state = if (Test-Path $key) { Get-ItemProperty $key } else { @{} }
Write-Host 'Browsers found:'
foreach ($p in $found) { $v = $state.$p; Write-Host ("  {0}`n      now: {1}" -f $p, $(if ($v -match 'GpuPreference=2') { 'High performance' } elseif ($v) { $v } else { 'Windows decides (usually the weak chip)' })) }

if ($Mode -eq 'check') { exit 0 }
$undo = $Mode -eq 'undo'
$answer = Read-Host ("`n{0} for all of them? (y/n)" -f $(if ($undo) { 'Go back to the default' } else { 'Use the fast graphics card' }))
if ($answer -notmatch '^[yY]') { Write-Host 'Nothing changed.'; exit 0 }

if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
foreach ($p in $found) {
  if ($undo) { Remove-ItemProperty -Path $key -Name $p -ErrorAction SilentlyContinue }
  else { Set-ItemProperty -Path $key -Name $p -Value 'GpuPreference=2;' }
}
Write-Host "`nDone. Close every browser window completely, then open it again."
Write-Host 'Check in Chrome / Edge: open chrome://gpu and look at the graphics card name.'
