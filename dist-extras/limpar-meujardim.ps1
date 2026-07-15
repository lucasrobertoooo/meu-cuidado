# =====================================================================
# Limpeza completa de versões antigas do Meu Jardim no Windows
# Rodar 1x antes de instalar "Meu Jardim Pro Setup 1.0.2.exe"
#
# COMO RODAR:
#   1. Salva esse arquivo no Desktop
#   2. Botão direito > "Executar com PowerShell"
#   3. Se reclamar de política: abre PowerShell como Admin e roda:
#        Set-ExecutionPolicy -Scope Process Bypass
#        cd $env:USERPROFILE\Desktop
#        .\limpar-meujardim.ps1
#   4. REINICIA o PC depois (importante!)
#   5. Só então roda o Setup do Meu Jardim Pro
# =====================================================================
$ErrorActionPreference = 'SilentlyContinue'
$patterns = @('meu-jardim','meu jardim','meujardim','com.lucas.meujardim')

Write-Host "[1/4] Procurando atalhos órfãos do Meu Jardim..." -ForegroundColor Cyan
$lnkRoots = @(
  "$env:USERPROFILE\Desktop",
  "$env:PUBLIC\Desktop",
  "$env:APPDATA\Microsoft\Windows\Start Menu",
  "$env:ProgramData\Microsoft\Windows\Start Menu"
)
$wsh = New-Object -ComObject WScript.Shell
foreach ($root in $lnkRoots) {
  Get-ChildItem -Path $root -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object {
    $tgt = ($wsh.CreateShortcut($_.FullName)).TargetPath
    foreach ($p in $patterns) {
      if (($tgt -match $p) -or ($_.Name -match $p)) {
        # NÃO apagar atalho do Meu Jardim Pro novo
        if ($_.Name -notmatch 'Meu Jardim Pro') {
          Write-Host "  apagado: $($_.FullName) -> $tgt" -ForegroundColor Yellow
          Remove-Item $_.FullName -Force
        }
        break
      }
    }
  }
}

Write-Host "[2/4] Apagando pastas residuais..." -ForegroundColor Cyan
$folders = @(
  "$env:LOCALAPPDATA\Programs\meu-jardim",
  "$env:LOCALAPPDATA\Programs\Meu Jardim",
  "$env:LOCALAPPDATA\meu-jardim-updater",
  "$env:APPDATA\meu-jardim",
  "$env:APPDATA\Meu Jardim",
  "${env:ProgramFiles}\Meu Jardim",
  "${env:ProgramFiles(x86)}\Meu Jardim"
)
foreach ($f in $folders) {
  if (Test-Path $f) {
    Write-Host "  apagado: $f" -ForegroundColor Yellow
    Remove-Item $f -Recurse -Force
  }
}

Write-Host "[3/4] Limpando Registry..." -ForegroundColor Cyan
$regRoots = @(
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
  'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
  'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall',
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths',
  'HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths',
  'HKCU:\Software\Classes'
)
foreach ($r in $regRoots) {
  Get-ChildItem $r -Recurse -ErrorAction SilentlyContinue | Where-Object {
    ($_.Name -match 'meu.?jardim') -and ($_.Name -notmatch 'meujardimpro')
  } | ForEach-Object {
    Write-Host "  apagado: $($_.Name)" -ForegroundColor Yellow
    Remove-Item $_.PSPath -Recurse -Force
  }
}
Remove-Item "HKCU:\Software\meu-jardim" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item "HKCU:\Software\Meu Jardim" -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "[4/4] Limpando cache Start Menu / Search..." -ForegroundColor Cyan
Stop-Process -Name SearchHost,StartMenuExperienceHost,explorer -Force -ErrorAction SilentlyContinue
Remove-Item "$env:LOCALAPPDATA\Packages\Microsoft.Windows.StartMenuExperienceHost_cw5n1h2txyewy\TempState\*" -Force -Recurse -ErrorAction SilentlyContinue
Start-Process explorer

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host "LIMPEZA CONCLUIDA." -ForegroundColor Green
Write-Host "AGORA: reinicie o PC e instale Meu Jardim Pro Setup 1.0.2.exe" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
