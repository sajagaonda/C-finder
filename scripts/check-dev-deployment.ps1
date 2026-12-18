$ErrorActionPreference = 'Continue'
$siteBase = 'https://cfinder-dev.cfinder.workers.dev'

function Test-PageCss([string]$pagePath, [string]$label) {
    $pageUrl = "$siteBase$pagePath"
    Write-Host "`n--- $label : $pageUrl ---" -ForegroundColor Cyan

    try {
        $pageResponse = Invoke-WebRequest -Uri $pageUrl -UseBasicParsing -TimeoutSec 30
        Write-Host "페이지 HTTP: $($pageResponse.StatusCode)" -ForegroundColor Green
        $cssPaths = [regex]::Matches($pageResponse.Content, 'href=["'']([^"'']+\.css(?:\?[^"'']*)?)["'']') |
            ForEach-Object { $_.Groups[1].Value } |
            Select-Object -Unique

        if (-not $cssPaths) {
            Write-Host "HTML에서 CSS 링크를 찾지 못했습니다." -ForegroundColor Yellow
            return
        }

        foreach ($cssPath in $cssPaths) {
            try {
                $assetUri = [System.Uri]::new([System.Uri]$pageUrl, $cssPath)
                $assetResponse = Invoke-WebRequest -Uri $assetUri.AbsoluteUri -UseBasicParsing -TimeoutSec 30
                Write-Host "CSS OK ($($assetResponse.StatusCode)): $($assetUri.AbsoluteUri)" -ForegroundColor Green
            } catch {
                Write-Host "CSS FAIL: $cssPath -- $($_.Exception.Message)" -ForegroundColor Red
            }
        }

        if ($pageResponse.Content -match '/C-finder/_next/') {
            Write-Host "오류: HTML에 GitHub Pages용 /C-finder 경로가 남아 있습니다." -ForegroundColor Red
        }
    } catch {
        Write-Host "페이지 요청 실패: $($_.Exception.Message)" -ForegroundColor Red
    }
}

Write-Host "`n===== 1. 메인 페이지 및 CSS =====" -ForegroundColor Cyan
Test-PageCss '/' '메인 페이지'

Write-Host "`n===== 2. 학생 인증 페이지 및 CSS =====" -ForegroundColor Cyan
Test-PageCss '/assessment/enter/' '학생 인증 페이지'

Write-Host "`n===== 3. 백엔드 Worker + D1 상태 =====" -ForegroundColor Cyan
try {
    $health = Invoke-RestMethod -Uri "$siteBase/api/v1/health" -TimeoutSec 30
    $health | ConvertTo-Json -Depth 8
} catch {
    Write-Host "Health API 요청 실패: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) { Write-Host $_.ErrorDetails.Message }
}

Write-Host "`n검사 완료. CSS는 각 항목이 HTTP 200이어야 정상입니다." -ForegroundColor Cyan
