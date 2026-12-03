# Abre el puerto de SIGAL en el firewall de Windows.
# Ejecutar en PowerShell COMO ADMINISTRADOR.

$port = 8080  # cambia a 80 si publicas con Nginx
$rule = "SIGAL HTTP LAN"

if (Get-NetFirewallRule -DisplayName $rule -ErrorAction SilentlyContinue) {
    Write-Host "La regla '$rule' ya existe."
} else {
    New-NetFirewallRule `
        -DisplayName $rule `
        -Direction Inbound `
        -Action Allow `
        -Protocol TCP `
        -LocalPort $port `
        -RemoteAddress LocalSubnet `
        -Profile Private,Domain
    Write-Host "Regla '$rule' creada para el puerto $port."
}
