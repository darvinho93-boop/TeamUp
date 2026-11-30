# Démarre (ou reprend) une soirée sur ce PC, sans internet (2026-11-30, docs/soiree-sur-pc.md).
#
#   powershell -ExecutionPolicy Bypass -File scripts\soiree\demarrer.ps1 -Code PS4EPT
#   … -Ip 127.0.0.1     sans routeur (à la maison)
#   … -SansFenetres     n'ouvre ni l'écran ni la régie
#
# Docker, la base, l'app, la vérification, puis l'écran et la régie. Chaque étape déjà faite est
# passée : après une panne ou un redémarrage du PC, c'est la même commande. Aucune donnée touchée.
param(
  [Parameter(Mandatory = $true)][string]$Code,
  [string]$Ip,
  [switch]$SansFenetres
)

$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location -LiteralPath $racine
$dossierDocker = 'C:\Program Files\Docker\Docker'
$env:PATH = "$dossierDocker\resources\bin;C:\Program Files\nodejs;$env:PATH"
$services = 'db', 'kong', 'auth', 'rest', 'realtime', 'storage'
$debut = Get-Date

function Etape([string]$texte) {
  Write-Host ''
  Write-Host "== $texte" -ForegroundColor Cyan
}
function Arreter([string]$texte) {
  Write-Host ''
  Write-Host "ARRÊT : $texte" -ForegroundColor Red
  exit 1
}
# Attend que $essai réponde vrai, et le montre ; faux si la limite est passée.
function Attendre([scriptblock]$essai, [int]$secondes) {
  $fin = (Get-Date).AddSeconds($secondes)
  while ((Get-Date) -lt $fin) {
    if (& $essai) { Write-Host ''; return $true }
    Write-Host '.' -NoNewline
    Start-Sleep -Seconds 2
  }
  Write-Host ''
  return $false
}
function DockerRepond {
  cmd /c 'docker info >nul 2>&1'
  return $LASTEXITCODE -eq 0
}
function ServicesArretes {
  $etats = cmd /c 'docker ps --filter name=supabase_ --format "{{.Names}} {{.Status}}" 2>nul'
  return @($services | Where-Object {
      $s = $_
      -not ($etats | Where-Object { $_ -match "^supabase_${s}_teamup Up" -and $_ -notmatch 'unhealthy|health: starting' })
    })
}
function AppRepond {
  try {
    $r = Invoke-WebRequest -Uri 'http://localhost:3000/regie/connexion' -UseBasicParsing -TimeoutSec 5
    return $r.StatusCode -eq 200
  } catch { return $false }
}

# Le lanceur de l'app est là : elle démarre, se construit, ou se relance après un arrêt.
function LanceurEnMarche {
  return [bool](Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
      Where-Object { $_.CommandLine -match 'soiree-pc\.mjs' })
}

Write-Host "Soirée $Code : démarrage ou reprise" -ForegroundColor Green

# Sans adresse sur le routeur, l'app ne peut pas démarrer : le dire tout de suite, pas après des
# minutes d'attente. Le routeur qui vient de s'allumer a droit à une minute.
if (-not $Ip) {
  Etape '0. Le routeur'
  function SurLeRouteur {
    return [bool](Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -like '192.168.10.*' })
  }
  if (-not (SurLeRouteur)) {
    Write-Host 'pas encore vu : je lui laisse une minute'
    if (-not (Attendre { SurLeRouteur } 60)) {
      Arreter ("le PC n'est pas relié au routeur.`n" +
        "  1. Le routeur est-il allumé depuis 2 minutes ?`n" +
        "  2. Le câble va-t-il du PC à une prise LAN du routeur (pas WAN) ?`n" +
        '  Puis relance ce démarrage.')
    }
  }
  Write-Host 'relié'
}

Etape '1. Docker'
if (DockerRepond) { Write-Host 'déjà en marche' }
else {
  Write-Host 'je le démarre (une à trois minutes)'
  Start-Process -FilePath "$dossierDocker\Docker Desktop.exe"
  if (-not (Attendre { DockerRepond } 360)) {
    Arreter 'Docker ne démarre pas. Ouvre « Docker Desktop » à la main, attends que sa baleine ne bouge plus, puis relance.'
  }
}

Etape '2. La base'
# Les services reviennent seuls avec Docker : on leur laisse le temps avant de les relancer.
if (@(ServicesArretes).Count) { [void](Attendre { @(ServicesArretes).Count -eq 0 } 60) }
if (@(ServicesArretes).Count) {
  Write-Host "je la démarre ($((ServicesArretes) -join ', ') manquent)"
  & "$racine\node_modules\.bin\supabase.CMD" start -x 'studio,imgproxy,mailpit,logflare,vector,edge-runtime,supavisor,postgres-meta' | Out-Null
  if (-not (Attendre { @(ServicesArretes).Count -eq 0 } 180)) {
    Arreter "la base ne démarre pas (manquent : $((ServicesArretes) -join ', ')). Relance ce démarrage."
  }
}
Write-Host 'prête'

Etape "3. L'app"
$dejaLancee = LanceurEnMarche
if (-not (AppRepond) -and $dejaLancee) {
  Write-Host 'elle démarre ou se relance déjà : je lui laisse 3 minutes'
  [void](Attendre { AppRepond } 180)
}
if (AppRepond) { Write-Host 'déjà en marche' }
else {
  $arguments = "--code $Code"
  if ($Ip) { $arguments += " --ip $Ip" }
  # Une app qui ne répond plus est remplacée, avec son lanceur.
  if ($dejaLancee -or (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue)) {
    $arguments += ' --remplacer'
  }
  $commande = "`$Host.UI.RawUI.WindowTitle = 'Team Up - app de la soirée (NE PAS FERMER)'; " +
  "Set-Location -LiteralPath '$($racine -replace "'", "''")'; node apps/app/scripts/soiree-pc.mjs $arguments"
  $codee = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($commande))
  Start-Process powershell.exe -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $codee -WindowStyle Minimized
  Write-Host "elle démarre dans sa fenêtre, réduite dans la barre des tâches. NE LA FERME PAS."
  if (-not (Attendre { AppRepond } 420)) {
    Arreter "l'app ne démarre pas : ouvre sa fenêtre dans la barre des tâches, la cause y est écrite."
  }
}
Write-Host 'prête'

Etape '4. La vérification'
$verifier = @('apps/app/scripts/soiree-verifier.mjs', '--code', $Code)
if ($Ip) { $verifier += '--ip', $Ip }
& node @verifier
$pret = $LASTEXITCODE -eq 0

if (-not $SansFenetres) {
  Etape "5. La régie et l'écran"
  Start-Process chrome.exe -ArgumentList '--new-window', "http://localhost:3000/regie/$Code/pilotage"
  Start-Sleep -Seconds 2
  Start-Process chrome.exe -ArgumentList '--new-window', "http://localhost:3000/ecran/$Code"
  Write-Host "Fenêtre de l'écran : glisse-la sur le projecteur, touche F11, puis clique « Activer le son »."
}

Write-Host ''
$duree = [int]((Get-Date) - $debut).TotalSeconds
if ($pret) { Write-Host "Tout est en marche ($duree s)." -ForegroundColor Green }
else { Write-Host "En marche ($duree s), mais il reste des points BLOQUANTS, listés plus haut." -ForegroundColor Yellow }
exit $(if ($pret) { 0 } else { 2 })
