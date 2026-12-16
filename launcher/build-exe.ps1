# Gera GeekCode.exe na raiz do projeto usando o compilador C# que já vem no Windows (.NET Framework 4).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'Compilador C# do .NET Framework 4 nao encontrado.' }

$out = Join-Path $root 'GeekCode.exe'
& $csc /nologo /codepage:65001 /optimize+ /target:exe /platform:anycpu `
  "/out:$out" `
  "/win32icon:$(Join-Path $here 'geekcode.ico')" `
  /reference:System.dll `
  (Join-Path $here 'GeekCodeLauncher.cs')
if ($LASTEXITCODE -ne 0) { throw "csc falhou ($LASTEXITCODE)" }
Write-Host "Gerado: $out"
