$ErrorActionPreference = "Stop"

$workerBase = "http://localhost:8787"

Write-Host "[1/4] 학생 인증 세션 생성"
$entryBody = @{
    accessCode = "LOCAL-MIDDLE-2026"
    grade = 1
    classNumber = 1
    studentNumber = 1
} | ConvertTo-Json

$entry = Invoke-RestMethod `
    -Uri "$workerBase/api/v1/student/enter" `
    -Method Post `
    -ContentType "application/json" `
    -Body $entryBody `
    -SessionVariable cfSession

if (-not $entry.ok -or $entry.schoolType -ne "MIDDLE") {
    throw "중학생 인증에 실패했습니다."
}

Write-Host "[2/4] 인증된 문항 목록 조회"
$bootstrap = Invoke-RestMethod `
    -Uri "$workerBase/api/v1/assessment/bootstrap" `
    -Method Get `
    -WebSession $cfSession

if (-not $bootstrap.ok -or $bootstrap.questions.Count -ne 64) {
    throw "중학생 문항 64개를 불러오지 못했습니다."
}

Write-Host "[3/4] 테스트 응답 64개 저장"
$answers = [object[]]::new(64)
$answers[0] = 1  # Q1 학년
$answers[1] = 1  # Q2 성별
$answers[2] = 4  # Q3 지역
$answers[3] = 1  # Q4 과목 1
$answers[4] = 2  # Q5 과목 2
$answers[5] = 3  # Q6 과목 3

for ($i = 6; $i -lt 64; $i++) {
    $answers[$i] = 4
}

$draftBody = @{
    answers = $answers
    currentPage = 0
    expectedRevision = 0
} | ConvertTo-Json -Depth 5

$saved = Invoke-RestMethod `
    -Uri "$workerBase/api/v1/assessment/responses" `
    -Method Put `
    -ContentType "application/json" `
    -Body $draftBody `
    -WebSession $cfSession

if (-not $saved.ok -or $saved.revision -ne 1) {
    throw "응답 임시 저장에 실패했습니다."
}

Write-Host "[4/4] 저장 데이터 재조회"
$stored = Invoke-RestMethod `
    -Uri "$workerBase/api/v1/assessment/responses" `
    -Method Get `
    -WebSession $cfSession

if ($stored.answers.Count -ne 64 -or $stored.revision -ne 1) {
    throw "저장된 응답을 다시 확인하지 못했습니다."
}

[PSCustomObject]@{
    ok = $stored.ok
    schoolType = $entry.schoolType
    versionId = $entry.versionId
    questionCount = $bootstrap.questions.Count
    savedAnswerCount = @($stored.answers | Where-Object { $null -ne $_ }).Count
    responseRevision = $stored.revision
    quotaConsumed = "아니오 (아직 최종 완료 전)"
} | Format-List

Write-Host "테스트 완료. 이 스크립트는 assessment_results / contract_usage를 생성하지 않습니다."
