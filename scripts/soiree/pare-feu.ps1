# Ouvre (ou referme avec -Fermer) le pare-feu de Windows pour les téléphones du wifi de la salle,
# et eux seuls (2026-11-30) : l'app (3000) et la base (54321), quel que soit le type de réseau que
# Windows donne au routeur. Demande une autorisation d'administrateur.
param([switch]$Fermer)

$nom = 'Team Up soirée'
$moi = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $moi.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  $arguments = "-NoExit -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  if ($Fermer) { $arguments += ' -Fermer' }
  Start-Process powershell.exe -Verb RunAs -ArgumentList $arguments
  exit
}

Remove-NetFirewallRule -DisplayName $nom -ErrorAction SilentlyContinue
if ($Fermer) {
  Write-Host 'Pare-feu : la règle de la soirée est retirée.' -ForegroundColor Green
} else {
  New-NetFirewallRule -DisplayName $nom -Direction Inbound -Protocol TCP -LocalPort 3000, 54321 `
    -RemoteAddress 192.168.10.0/24 -Action Allow -Profile Any | Out-Null
  Write-Host 'Pare-feu ouvert pour les téléphones du wifi TeamUp. Tu peux fermer cette fenêtre.' -ForegroundColor Green
}
