# Meu Jardim Pro - Script de Recuperacao de Dados v2
# Executa em modo READ-ONLY. Nao modifica nada da pasta original do app.
#
# COMO EXECUTAR (mais confiavel, evita bloqueio de execution policy):
#   1. Abre o menu Iniciar, digita "powershell", tecla Enter
#   2. Na janela azul, cola o comando abaixo e tecla Enter:
#         powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\Desktop\recuperar-jardim.ps1"
#      (Se o script nao esta no Desktop, ajusta o caminho)
#
# Se preferir clique direito -> "Executar com PowerShell" tambem funciona
# em maquinas com policy nao-Restricted.

$ErrorActionPreference = 'Continue'
$scriptVersion = 'v2.0-2026-07-02'

# ========================================================
# Setup de destino - a prova de OneDrive KFM
# ========================================================
# Salva DIRETO em C:\Users\<user>\jardim-recovery-<ts>\ que nunca e redirecionado pelo OneDrive.
$stamp = Get-Date -Format "yyyy-MM-dd-HHmmss"
$recoveryDir = Join-Path $env:USERPROFILE "jardim-recovery-$stamp"
$logFile = Join-Path $env:USERPROFILE "jardim-recovery-$stamp.log"

# Bootstrap: cria pasta destino ANTES de qualquer coisa. Se falhar, imprime erro grande e para.
try {
    New-Item -ItemType Directory -Force -Path $recoveryDir -ErrorAction Stop | Out-Null
} catch {
    Write-Host ""
    Write-Host "================================================================" -ForegroundColor Red
    Write-Host " ERRO CRITICO: nao consegui criar pasta em $env:USERPROFILE" -ForegroundColor Red
    Write-Host " Motivo: $_" -ForegroundColor Red
    Write-Host "================================================================" -ForegroundColor Red
    Read-Host "Pressione Enter para fechar"
    exit 1
}

# Funcao de log dupla: escreve no console E em arquivo separado, pra ela conseguir enviar mesmo se
# a janela fechar rapido. `Tee-Object` nao funciona bem em PS 5.1 legacy.
function LogLine($msg, $color = 'White') {
    Write-Host $msg -ForegroundColor $color
    try { Add-Content -Path $logFile -Value $msg -Encoding UTF8 } catch {}
}

LogLine ""
LogLine "===============================================" 'Cyan'
LogLine " Meu Jardim Pro - Recovery $scriptVersion" 'Cyan'
LogLine "===============================================" 'Cyan'
LogLine ""
LogLine "Usuario Windows:     $env:USERNAME"
LogLine "APPDATA (Roaming):   $env:APPDATA"
LogLine "USERPROFILE:         $env:USERPROFILE"
LogLine "Data/hora:           $(Get-Date)"
LogLine "Pasta destino:       $recoveryDir"
LogLine "Log salvo em:        $logFile"
LogLine ""

# ========================================================
# 1. Localiza pasta do app (checa multiplos paths possiveis)
# ========================================================
LogLine "[1/6] Procurando pasta do app..." 'Yellow'

$possibleStateDirs = @(
    (Join-Path $env:APPDATA "Meu Jardim Pro"),
    (Join-Path $env:APPDATA "meu-jardim-pro"),
    (Join-Path $env:LOCALAPPDATA "Meu Jardim Pro"),
    (Join-Path $env:APPDATA "Meu Jardim"),                    # legacy v0.x
    (Join-Path $env:APPDATA "meu-jardim")                     # legacy npm name
)

$foundStateDirs = @()
foreach ($p in $possibleStateDirs) {
    if (Test-Path $p) {
        LogLine "    ENCONTRADO: $p" 'Green'
        $foundStateDirs += $p
    } else {
        LogLine "    (nao existe) $p"
    }
}
LogLine ""

if ($foundStateDirs.Count -eq 0) {
    LogLine "[X] Nenhuma pasta do app encontrada nos paths esperados." 'Red'
    LogLine "    Talvez o app foi instalado em outro usuario Windows," 'Red'
    LogLine "    ou o Windows redirecionou %APPDATA% pra outro lugar." 'Red'
    LogLine ""
    LogLine "Log salvo em: $logFile" 'Yellow'
    Read-Host "Pressione Enter para fechar"
    exit 1
}

# ========================================================
# 2. Varre TODOS os arquivos em cada pasta encontrada
# ========================================================
LogLine "[2/6] Varrendo arquivos das pastas encontradas..." 'Yellow'

$totalCopied = 0
foreach ($stateDir in $foundStateDirs) {
    LogLine ""
    LogLine "  Pasta: $stateDir" 'Cyan'
    $files = Get-ChildItem -Path $stateDir -File -ErrorAction SilentlyContinue
    if ($files.Count -eq 0) {
        LogLine "    (vazia)"
        continue
    }
    LogLine "    $($files.Count) arquivo(s):"
    foreach ($f in $files) {
        $sizeKb = [Math]::Round($f.Length / 1KB, 2)
        LogLine "      - $($f.Name)  ($sizeKb KB, mod $($f.LastWriteTime))"
        try {
            # Nome prefixado com hash da pasta origem pra nao colidir se 2 pastas tiverem 'state.json'
            $prefix = ($stateDir -replace '[\\/:]', '_').Substring([Math]::Max(0, $stateDir.Length - 20))
            $destName = $prefix + "_" + $f.Name
            Copy-Item -Path $f.FullName -Destination (Join-Path $recoveryDir $destName) -Force -ErrorAction Stop
            $totalCopied++
        } catch {
            LogLine "        ERRO copiando: $_" 'Red'
        }
    }
}
LogLine ""
LogLine "  Total copiado: $totalCopied arquivo(s)" 'Green'
LogLine ""

# ========================================================
# 3. Analisa cada JSON copiado - sumario de dados dentro
# ========================================================
LogLine "[3/6] Analisando conteudo dos JSONs..." 'Yellow'

$report = @()
$jsonCandidates = Get-ChildItem -Path $recoveryDir -File | Where-Object {
    $_.Extension -eq ".json" -or $_.Name -match "\.json\." -or $_.Name -like "*.tmp"
}

foreach ($f in $jsonCandidates) {
    $summary = [PSCustomObject]@{
        Arquivo = $f.Name
        KB = [Math]::Round($f.Length / 1KB, 2)
        Modif = $f.LastWriteTime
        XP = $null
        Notas = $null
        Prio = $null
        Ciclo = $null
        Livros = $null
        Valido = $false
        Erro = $null
    }
    try {
        $raw = Get-Content -Path $f.FullName -Raw -ErrorAction Stop
        if (-not $raw -or $raw.Trim().Length -eq 0) {
            $summary.Erro = "arquivo vazio"
            $report += $summary
            continue
        }
        $json = $raw | ConvertFrom-Json -ErrorAction Stop
        $summary.Valido = $true
        $summary.XP = $json.xp
        $summary.Notas = if ($json.notes -and $json.notes.items) { $json.notes.items.Count } else { 0 }
        $summary.Prio = if ($json.intents) { $json.intents.Count } else { 0 }
        $summary.Ciclo = if ($json.cycle -and $json.cycle.entries) { ($json.cycle.entries.PSObject.Properties | Measure-Object).Count } else { 0 }
        $livrosLendo = if ($json.reading -and $json.reading.books -and $json.reading.books.reading) { $json.reading.books.reading.Count } else { 0 }
        $livrosLidos = if ($json.reading -and $json.reading.books -and $json.reading.books.finished) { $json.reading.books.finished.Count } else { 0 }
        $summary.Livros = "$livrosLendo/$livrosLidos"
    } catch {
        $msg = $_.Exception.Message
        $summary.Erro = $msg.Substring(0, [Math]::Min(60, $msg.Length))
    }
    $report += $summary
}

if ($report.Count -eq 0) {
    LogLine "    Nenhum JSON pra analisar."
} else {
    $tableStr = ($report | Format-Table -AutoSize | Out-String)
    LogLine $tableStr
    try {
        $tableStr | Out-File -FilePath (Join-Path $recoveryDir "_ANALISE.txt") -Encoding UTF8
    } catch {}
}

# ========================================================
# 4. Shadow copies do Windows (System Restore / File History)
# ========================================================
LogLine "[4/6] Verificando shadow copies..." 'Yellow'
try {
    $vss = & vssadmin list shadows 2>&1
    if ($LASTEXITCODE -eq 0) {
        $lines = ($vss | Out-String).Split("`n") | Where-Object { $_ -match "Shadow Copy|Original Volume|Contained" } | Select-Object -First 20
        if ($lines) {
            LogLine "    Shadow copies disponiveis:" 'Green'
            $lines | ForEach-Object { LogLine "      $_" }
            LogLine ""
            LogLine "    -> RESTAURACAO MANUAL RECOMENDADA:" 'Green'
            LogLine "       1. Abra o Explorer, va em $($foundStateDirs[0])" 'Green'
            LogLine "       2. Clique DIREITO na pasta pai (uma acima)" 'Green'
            LogLine "       3. 'Restaurar versoes anteriores'" 'Green'
            LogLine "       4. Escolhe uma versao ANTES da perda, extrai state.json" 'Green'
        } else {
            LogLine "    Sem shadow copies para essa unidade."
        }
    } else {
        LogLine "    vssadmin precisa de admin. Sem shadow copy check." 'DarkYellow'
    }
} catch {
    LogLine "    vssadmin indisponivel: $_" 'DarkYellow'
}
LogLine ""

# ========================================================
# 5. Procura exports manuais em multiplos locais (inclusive OneDrive)
# ========================================================
LogLine "[5/6] Procurando exports manuais (meu-jardim-backup-*.json)..." 'Yellow'

$searchPaths = @(
    [Environment]::GetFolderPath("Desktop"),
    [Environment]::GetFolderPath("MyDocuments"),
    (Join-Path $env:USERPROFILE "Downloads"),
    (Join-Path $env:USERPROFILE "Desktop"),
    (Join-Path $env:USERPROFILE "Documents"),
    (Join-Path $env:USERPROFILE "OneDrive"),
    (Join-Path $env:USERPROFILE "OneDrive\Desktop"),
    (Join-Path $env:USERPROFILE "OneDrive\Documentos"),
    (Join-Path $env:USERPROFILE "OneDrive\Documents"),
    (Join-Path $env:USERPROFILE "OneDrive\Downloads"),
    (Join-Path $env:USERPROFILE "OneDrive\Área de Trabalho")
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique

$foundExports = @()
foreach ($p in $searchPaths) {
    try {
        LogLine "    varrendo: $p"
        $found = Get-ChildItem -Path $p -Filter "meu-jardim-backup-*.json" -Recurse -ErrorAction SilentlyContinue -Depth 3
        $foundExports += $found
    } catch {}
}

if ($foundExports.Count -gt 0) {
    LogLine ""
    LogLine "    Encontrei $($foundExports.Count) export(s) manual(is):" 'Green'
    foreach ($e in $foundExports) {
        $sizeKb = [Math]::Round($e.Length / 1KB, 2)
        LogLine "      - $($e.FullName)  ($sizeKb KB, $($e.LastWriteTime))" 'Green'
        try {
            Copy-Item -Path $e.FullName -Destination (Join-Path $recoveryDir "export_$($e.Name)") -Force
        } catch {}
    }
} else {
    LogLine "    Nenhum export manual encontrado."
}
LogLine ""

# ========================================================
# 6. Verifica execution policy e outros diagnosticos
# ========================================================
LogLine "[6/6] Diagnostico do ambiente..." 'Yellow'
try {
    $execPol = Get-ExecutionPolicy -Scope CurrentUser
    LogLine "    ExecutionPolicy (CurrentUser): $execPol"
    $execPolLM = Get-ExecutionPolicy -Scope LocalMachine
    LogLine "    ExecutionPolicy (LocalMachine): $execPolLM"
} catch {
    LogLine "    Nao consegui checar execution policy: $_"
}
LogLine "    PSVersion: $($PSVersionTable.PSVersion)"
LogLine ""

# ========================================================
# Conclusao
# ========================================================
LogLine "================================================================" 'Cyan'
LogLine " Concluido" 'Cyan'
LogLine "================================================================" 'Cyan'
LogLine ""
LogLine "Todos os candidatos copiados pra:" 'Green'
LogLine "  $recoveryDir" 'Green'
LogLine ""
LogLine "Log completo em: $logFile" 'Yellow'
LogLine ""
LogLine "Compacta a pasta jardim-recovery-* em ZIP e envia pro Lucas." 'White'
LogLine "IMPORTANTE: nao abre o app ate ele confirmar restauracao." 'Yellow'
LogLine ""

# Abre o Explorer na pasta destino
try { Start-Process explorer.exe $recoveryDir } catch {}

Read-Host "Pressione Enter para fechar"
