param(
    [string]$NodePath = 'node',
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '../dist')
)

$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path $PSScriptRoot -Parent
& $NodePath (Join-Path $projectDirectory 'src/build-web.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Web build failed.' }

$stage = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('lantern-release-' + [guid]::NewGuid()))
try {
    Copy-Item -LiteralPath (Join-Path $projectDirectory 'src/index.html') -Destination $stage.FullName
    foreach ($file in @('LICENSE', 'CREDITS.md')) {
        Copy-Item -LiteralPath (Join-Path $projectDirectory $file) -Destination $stage.FullName
    }
    @'
# Đảo Đèn Lồng v1.0.0

Giải nén toàn bộ ZIP rồi mở index.html bằng Edge hoặc Chrome có WebGL.
Chọn Bắt đầu hành trình, rồi Vào đảo. Có thể chơi offline.

WASD di chuyển, kéo chuột hoặc dùng ← → để xoay camera.
Space nhảy, Shift lướt, E nạp đèn hoặc châm dầu, Q Tỏa Sáng, Esc/P tạm dừng.
'@ | Set-Content -LiteralPath (Join-Path $stage.FullName 'README.md') -Encoding utf8
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    $archive = Join-Path $OutputDirectory 'dao-den-long-v1.0.0-web.zip'
    $entries = Get-ChildItem -LiteralPath $stage.FullName -File | Select-Object -ExpandProperty FullName
    Compress-Archive -LiteralPath $entries -DestinationPath $archive -Force
    $hash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
    Write-Output "$hash  dao-den-long-v1.0.0-web.zip"
} finally {
    Get-ChildItem -LiteralPath $stage.FullName -File | Remove-Item
    Remove-Item -LiteralPath $stage.FullName
}
