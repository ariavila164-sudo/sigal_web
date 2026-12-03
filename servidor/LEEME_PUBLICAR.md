# Publicar SIGAL en la red local (Windows)

Esta guía adapta la *Guía para publicar AgentLab* a SIGAL. SIGAL es una
aplicación **estática** (HTML + CSS + JavaScript): no necesita Flask, Waitress
ni SQL Server. Solo necesita un servidor que entregue los archivos y una regla
de firewall para que las demás computadoras del aula puedan abrirla.

> Importante: la "base de datos" de SIGAL vive en el `localStorage` de cada
> navegador. Cada computadora tiene sus propios datos y no se comparten entre
> equipos. Si necesitas una base compartida, hace falta un backend (por
> ejemplo el Flask + SQL Server de la guía original) y conectar el front-end a
> una API. Eso no está implementado en esta versión.

## Opción A - Servidor rápido con Python (recomendada para la práctica)

1. Copia la carpeta `sigal_web` al equipo servidor, por ejemplo
   `C:\apps\sigal_web`.
2. Comprueba que Python 3 esté instalado:
   ```powershell
   py --version
   ```
3. Ejecuta `servidor\iniciar_servidor.bat` (doble clic). Deja la ventana abierta.
   El servidor escucha en el puerto **8080** y en todas las interfaces.
4. En el propio servidor abre `http://127.0.0.1:8080`.
5. Averigua la IP del servidor:
   ```powershell
   ipconfig
   ```
   Ejemplo: `192.168.2.118`.
6. Desde otra computadora de la misma red abre:
   ```
   http://192.168.2.118:8080
   ```
   No uses `localhost` en el cliente: apunta a la computadora del alumno.

### Abrir el firewall (PowerShell como administrador)

```powershell
New-NetFirewallRule `
    -DisplayName "SIGAL HTTP LAN" `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalPort 8080 `
    -RemoteAddress LocalSubnet `
    -Profile Private,Domain
```

También puedes ejecutar `servidor\regla_firewall.ps1` desde una consola
elevada. Si el puerto 8080 está ocupado, cambia `set "PORT=8080"` en el .bat.

## Opción B - Nginx en el puerto 80

Sigue la guía original (secciones 6 y 7) con estos cambios:

1. Descarga Nginx para Windows y descomprímelo en `C:\nginx`.
2. Respalda `C:\nginx\conf\nginx.conf`.
3. Reemplázalo por `servidor\nginx_sigal.conf` (ajusta la ruta `root` si el
   proyecto está en otra carpeta).
4. Comprueba y arranca:
   ```powershell
   Set-Location C:\nginx
   .\nginx.exe -t
   Start-Process -FilePath C:\nginx\nginx.exe -WorkingDirectory C:\nginx
   ```
5. Abre el puerto 80 con la misma regla de firewall, cambiando
   `-LocalPort 8080` por `-LocalPort 80`.
6. Prueba `http://127.0.0.1` en el servidor y `http://IP_DEL_SERVIDOR` desde
   otro equipo.

## Iniciar al encender el servidor (opcional)

En el Programador de tareas crea una tarea:

| Campo | Valor |
| --- | --- |
| Nombre | SIGAL Web |
| Desencadenador | Al iniciar el sistema (retraso de 1 minuto) |
| Acción | Iniciar un programa |
| Programa | `C:\apps\sigal_web\servidor\iniciar_servidor.bat` |
| Iniciar en | `C:\apps\sigal_web` |

Para Nginx crea otra tarea con programa `C:\nginx\nginx.exe` e Iniciar en
`C:\nginx`. Comprueba los procesos y los logs; el estado de la tarea por sí
solo no confirma que el sitio siga disponible.

## Comprobaciones antes de dar la práctica por publicada

- [ ] Abre el sitio desde dos computadoras distintas.
- [ ] Inicia sesión con `mar_admin / 12345` y con `rodro_usuario / 12345`.
- [ ] Crea un espacio, un profesor y una asignación.
- [ ] Genera un reporte y expórtalo.
- [ ] Cambia el tema en Ajustes y guarda.
- [ ] Cierra sesión y vuelve a entrar.
- [ ] Comprueba que el puerto solo se abrió en la red local (perfil
      Privado/Dominio), sin reenviar puertos en el router.

## Limitaciones y seguridad

- Sin login compartido: los datos son por navegador. Al limpiar los datos del
  navegador se pierde la información.
- HTTP sin cifrar: úsalo solo en una red de confianza y con datos de práctica.
- No abras los puertos de SQL Server ni reenvíes puertos del router.
- Para uso institucional real: backend con autenticación, base de datos
  centralizada, HTTPS y respaldos.
