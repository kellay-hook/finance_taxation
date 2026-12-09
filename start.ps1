
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'prototype'
$apiHealth = 'http://127.0.0.1:8000/api/v1/health'
$env:SEED_DEMO_DATA = '0'
$env:ALLOW_LOCAL_RESET = '1'
$env:AUTO_CREATE_TABLES = '1'
$env:APP_ENV = 'development'
function Test-TcpPort([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $task = $client.ConnectAsync('127.0.0.1', $Port)
        if (-not $task.Wait(400)) { return $false }
        return $client.Connected
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}
function Ensure-Ollama {
    if (Test-TcpPort 11434) {
        Write-Host '本地 Ollama 已运行（:11434），AI 可使用本地模型。' -ForegroundColor Green
        return
    }
    $ollama = Get-Command ollama -ErrorAction SilentlyContinue
    if (-not $ollama) {
        Write-Host '未安装 Ollama，AI 将使用 DeepSeek 或知识库模式。' -ForegroundColor Yellow
        return
    }
    Write-Host '正在启动本地 Ollama（qwen2:7b-instruct 等模型）...' -ForegroundColor Cyan
    Start-Process -FilePath $ollama.Source -ArgumentList @('serve') -WindowStyle Hidden
    for ($i = 0; $i -lt 15; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-TcpPort 11434) {
            Write-Host '本地 Ollama 已就绪。' -ForegroundColor Green
            return
        }
    }
    Write-Host 'Ollama 启动较慢，稍后可在页面「AI 设置」中点击测试连接。' -ForegroundColor Yellow
}
function Test-ApiReady {
    try {
        $result = Invoke-RestMethod -Uri $apiHealth -TimeoutSec 2
        return $result.status -eq 'ok'
    } catch {
        return $false
    }
}
Set-Location $root
if (-not (Test-ApiReady)) {
    $listener = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        throw '端口 8000 已被其他进程占用，请先关闭该进程后重试。'
    }
    Write-Host '正在启动财税云台后端（FastAPI :8000）...' -ForegroundColor Cyan
    Start-Process -FilePath 'python' -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1', '--port', '8000') -WorkingDirectory $backend -WindowStyle Hidden
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        if (Test-ApiReady) { $ready = $true; break }
    }
    if (-not $ready) {
        throw '后端启动失败，请确认 Python 依赖已安装。'
    }
} else {
    Write-Host '检测到财税云台后端已在运行。' -ForegroundColor Green
}
$webListener = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($webListener) {
    $webProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $($webListener.OwningProcess)" -ErrorAction SilentlyContinue
    if ($webProcess -and $webProcess.CommandLine -match 'finance_taxation.*prototype' -and $webProcess.CommandLine -match 'vite') {
        Write-Host '检测到旧的前端开发服务，正在重启以避免缓存问题...' -ForegroundColor Yellow
        Stop-Process -Id $webProcess.ProcessId -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    } else {
        throw '端口 5173 已被其他程序占用，请先关闭后重试。'
    }
}
Ensure-Ollama
Set-Location $frontend
Write-Host '正在检查前端依赖（corepack yarn）...' -ForegroundColor Cyan
corepack yarn install
if ($LASTEXITCODE -ne 0) { throw '前端依赖安装失败' }
Write-Host '财税云台已启动：http://localhost:5173/login' -ForegroundColor Green
Write-Host '首次使用请在页面中完成首次初始化；已有账号可直接登录。' -ForegroundColor Yellow
corepack yarn dev --open /login


