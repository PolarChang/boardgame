<#
.SYNOPSIS
Parameterized CLI wrapper for uploading, executing, downloading, and closing Colab rulebook import sessions.
#>
param(
    [Parameter(Mandatory)][ValidateSet('prepare', 'execute', 'download', 'close')][string]$Action,
    [Parameter(Mandatory)][string]$Runtime,
    [Parameter(Mandatory)][string]$SessionId,
    [string]$Project = 'boardgame-rules-507516',
    [string]$AuthConfig = 'D:/Boardgame/tmp/colab-gcloud-auth',
    [string]$BundlePath,
    [string]$BundleSha256,
    [string]$RemoteBundlePath,
    [string]$CodePath,
    [string]$ExecutionId,
    [string]$RemoteResultsPath,
    [int[]]$Pages,
    [string]$OutDir = 'D:/Boardgame/tmp',
    [string]$FilePrefix = 'colab-page'
)

$ErrorActionPreference = 'Stop'
$env:CLOUDSDK_CONFIG = $AuthConfig
$colabToken = gcloud auth application-default print-access-token --quiet
if ($LASTEXITCODE -ne 0 -or !$colabToken) { throw 'Unable to obtain Colab OAuth token' }

$headers = @{
    Authorization = "Bearer $colabToken"
    'x-goog-user-project' = $Project
    Accept = 'application/json, text/event-stream'
}
$api = 'https://colaboratory.googleapis.com'
$sessionName = "$Runtime/sessions/$SessionId"

function Invoke-Colab([string]$Name, [hashtable]$Arguments) {
    $body = @{ jsonrpc = '2.0'; id = 1; method = 'tools/call'; params = @{ name = $Name; arguments = $Arguments } } | ConvertTo-Json -Depth 12 -Compress
    $r = Invoke-WebRequest "$api/mcp" -Method Post -Headers $headers -ContentType 'application/json' -Body $body -TimeoutSec 620
    $raw = $r.Content
    if ($r.Headers['Content-Type'] -match 'text/event-stream') {
        $raw = (($raw -split "`n") | Where-Object { $_ -match '^data:' } | Select-Object -Last 1) -replace '^data:\s*', ''
    }
    $message = $raw | ConvertFrom-Json
    if ($message.error) { throw ($message.error | ConvertTo-Json -Compress -Depth 8) }
    if ($message.result.isError) { throw ($message.result.content | ConvertTo-Json -Compress -Depth 8) }
    return $message.result
}

function Get-ColabConnection {
    $connection = (Invoke-RestMethod "$api/v1beta/$Runtime" -Headers $headers -TimeoutSec 20).connectionInfo
    if (!$connection.url.StartsWith('https://') -or !$connection.token) { throw 'No trusted runtime proxy connection' }
    return $connection
}

switch ($Action) {
    'prepare' {
        if (!$BundlePath -or !$BundleSha256 -or !$RemoteBundlePath) {
            throw 'prepare requires -BundlePath, -BundleSha256, and -RemoteBundlePath'
        }
        $actualHash = (Get-FileHash -LiteralPath $BundlePath -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($actualHash -ne $BundleSha256.ToLowerInvariant()) {
            throw "Bundle SHA-256 mismatch: expected $BundleSha256, got $actualHash"
        }
        $connection = Get-ColabConnection
        $proxyHeaders = @{ 'X-Colab-Runtime-Proxy-Token' = $connection.token }
        $payload = @{ type = 'file'; format = 'base64'; content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($BundlePath)) } | ConvertTo-Json -Compress
        $uploadUrl = $connection.url.TrimEnd('/') + '/api/contents/' + $RemoteBundlePath.TrimStart('/')
        $upload = Invoke-WebRequest $uploadUrl -Method Put -Headers $proxyHeaders -Body $payload -ContentType 'application/json' -TimeoutSec 120
        "Upload HTTP $($upload.StatusCode)"
        Invoke-Colab 'create_session' @{ parent = $Runtime; sessionId = $SessionId } | ConvertTo-Json -Depth 6
    }
    'execute' {
        if (!$CodePath -or !$ExecutionId) { throw 'execute requires -CodePath and -ExecutionId' }
        Invoke-Colab 'execute_code' @{ session = $sessionName; executionId = $ExecutionId; code = (Get-Content -LiteralPath $CodePath -Raw) } | ConvertTo-Json -Depth 10
    }
    'download' {
        if (!$RemoteResultsPath -or !$Pages -or $Pages.Count -eq 0) {
            throw 'download requires -RemoteResultsPath and -Pages'
        }
        if (!(Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
        $connection = Get-ColabConnection
        $proxyHeaders = @{ 'X-Colab-Runtime-Proxy-Token' = $connection.token }
        $base = $connection.url.TrimEnd('/') + '/files/' + $RemoteResultsPath.Trim('/')
        foreach ($pageNum in $Pages) {
            $padded = '{0:D4}' -f $pageNum
            $file = "page-$padded.json"
            $outFile = Join-Path $OutDir "$FilePrefix-$file"
            Invoke-WebRequest "$base/$file" -Headers $proxyHeaders -OutFile $outFile -TimeoutSec 30
            "Downloaded $outFile"
        }
    }
    'close' {
        Invoke-Colab 'delete_session' @{ name = $sessionName } | Out-Null
        "Closed $sessionName"
    }
}
