$ErrorActionPreference = 'Stop'

$configPath = Join-Path (Get-Location) 'wrangler.dev.jsonc'
if (-not (Test-Path $configPath)) {
    throw '프로젝트 최상위 폴더에서 실행해 주세요. wrangler.dev.jsonc를 찾을 수 없습니다.'
}

$configText = Get-Content $configPath -Raw
if ($configText -match 'REPLACE_WITH_D1_DATABASE_ID') {
    throw 'wrangler.dev.jsonc의 database_id를 실제 cfinder-dev D1 ID로 먼저 교체해 주세요.'
}

Write-Host "`n[1/3] TypeScript 검사" -ForegroundColor Cyan
npm run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript 검사에 실패했습니다. 배포를 중단합니다.' }

Write-Host "`n[2/3] Cloudflare용 정적 파일 빌드" -ForegroundColor Cyan
$env:NEXT_PUBLIC_BASE_PATH = ''
$env:NEXT_PUBLIC_CFINDER_API_BASE_URL = ''
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Next.js 빌드에 실패했습니다. 배포를 중단합니다.' }
}
finally {
    Remove-Item Env:NEXT_PUBLIC_BASE_PATH -ErrorAction SilentlyContinue
    Remove-Item Env:NEXT_PUBLIC_CFINDER_API_BASE_URL -ErrorAction SilentlyContinue
}

if (-not (Test-Path '.\out\index.html')) {
    throw 'out\index.html이 없습니다. 정적 빌드 결과를 확인해 주세요.'
}

Write-Host "`n[3/3] Cloudflare DEV 배포" -ForegroundColor Cyan
npx wrangler deploy --config .\wrangler.dev.jsonc
if ($LASTEXITCODE -ne 0) { throw 'Cloudflare 배포에 실패했습니다.' }

Write-Host "`nDEV 배포 완료. Wrangler가 출력한 workers.dev 주소를 확인해 주세요." -ForegroundColor Green
