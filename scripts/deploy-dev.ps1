$ErrorActionPreference = 'Stop'

$configPath = Join-Path (Get-Location) 'wrangler.dev.jsonc'
if (-not (Test-Path $configPath)) {
    throw '프로젝트 최상위 폴더에서 실행해 주세요. wrangler.dev.jsonc를 찾을 수 없습니다.'
}

$configText = Get-Content $configPath -Raw
if ($configText -match 'REPLACE_WITH_D1_DATABASE_ID') {
    throw 'wrangler.dev.jsonc의 database_id를 실제 cfinder-dev D1 ID로 먼저 교체해 주세요.'
}

Write-Host "`n[1/4] TypeScript 검사" -ForegroundColor Cyan
npm run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript 검사에 실패했습니다. 배포를 중단합니다.' }

Write-Host "`n[2/4] 이전 빌드 산출물 정리" -ForegroundColor Cyan
Write-Host "주의: 로컬 npm run dev 서버를 먼저 종료한 상태에서 실행해 주세요."
if (Test-Path '.\.next') {
    Remove-Item '.\.next' -Recurse -Force
}
if (Test-Path '.\out') {
    Remove-Item '.\out' -Recurse -Force
}

Write-Host "`n[3/4] Cloudflare 전용 정적 파일 빌드" -ForegroundColor Cyan

$hadCloudflareFlag = Test-Path Env:CFINDER_CLOUDFLARE_BUILD
$oldCloudflareFlag = $env:CFINDER_CLOUDFLARE_BUILD
$hadApiBase = Test-Path Env:NEXT_PUBLIC_CFINDER_API_BASE_URL
$oldApiBase = $env:NEXT_PUBLIC_CFINDER_API_BASE_URL

try {
    # next.config.js에서 이 명시적 플래그를 우선 적용해 /C-finder 경로를 차단합니다.
    $env:CFINDER_CLOUDFLARE_BUILD = 'true'
    $env:NEXT_PUBLIC_CFINDER_API_BASE_URL = ''

    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Next.js 빌드에 실패했습니다. 배포를 중단합니다.' }
}
finally {
    if ($hadCloudflareFlag) {
        $env:CFINDER_CLOUDFLARE_BUILD = $oldCloudflareFlag
    } else {
        Remove-Item Env:CFINDER_CLOUDFLARE_BUILD -ErrorAction SilentlyContinue
    }

    if ($hadApiBase) {
        $env:NEXT_PUBLIC_CFINDER_API_BASE_URL = $oldApiBase
    } else {
        Remove-Item Env:NEXT_PUBLIC_CFINDER_API_BASE_URL -ErrorAction SilentlyContinue
    }
}

if (-not (Test-Path '.\out\index.html')) {
    throw 'out\index.html이 없습니다. 정적 빌드 결과를 확인해 주세요.'
}

Write-Host "`n[빌드 결과 검증] CSS 경로 확인" -ForegroundColor Cyan
$htmlFiles = Get-ChildItem '.\out' -Recurse -File -Filter '*.html'
$wrongBasePath = Select-String -Path $htmlFiles.FullName -Pattern '/C-finder/_next/'
if ($wrongBasePath) {
    $wrongBasePath | ForEach-Object { Write-Host $_.Line -ForegroundColor Red }
    throw '빌드된 HTML에 /C-finder/_next 경로가 남아 있습니다. Cloudflare 배포를 중단합니다.'
}

$cssReferences = @()
foreach ($htmlFile in $htmlFiles) {
    $htmlText = Get-Content $htmlFile.FullName -Raw
    foreach ($match in [regex]::Matches($htmlText, 'href=["'']([^"'']+\.css(?:\?[^"'']*)?)["'']')) {
        $cssReferences += $match.Groups[1].Value
    }
}
$cssReferences = $cssReferences | Select-Object -Unique

if (-not $cssReferences) {
    throw '빌드된 HTML에서 CSS 참조를 찾지 못했습니다. 빌드 결과를 확인해 주세요.'
}

foreach ($cssReference in $cssReferences) {
    if ($cssReference -match '^https?://') { continue }

    $cssUri = [System.Uri]::new([System.Uri]'https://cfinder-build.local/', $cssReference)
    $relativeCssPath = [Uri]::UnescapeDataString($cssUri.AbsolutePath.TrimStart('/'))
    $localCssPath = Join-Path (Resolve-Path '.\out').Path ($relativeCssPath -replace '/', '\')

    if (-not (Test-Path $localCssPath)) {
        throw "HTML이 참조하는 CSS 파일이 빌드 폴더에 없습니다: $cssReference"
    }
}
Write-Host "CSS 경로 및 파일 확인 완료: $($cssReferences.Count)개" -ForegroundColor Green

Write-Host "`n[4/4] Cloudflare DEV 배포" -ForegroundColor Cyan
npx wrangler deploy --config .\wrangler.dev.jsonc
if ($LASTEXITCODE -ne 0) { throw 'Cloudflare 배포에 실패했습니다.' }

Write-Host "`nDEV 배포 완료." -ForegroundColor Green
Write-Host "배포 후 .\scripts\check-dev-deployment.ps1 을 실행해 CSS가 HTTP 200인지 확인해 주세요."
