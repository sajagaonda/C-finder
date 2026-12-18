# LOCAL ONLY. Run from the project root while Wrangler is running.
param([switch]$IncludeClassAllocated)
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:8787/api/v1'
function Enter-Student([string]$code,[int]$grade,[int]$classNumber,[int]$number) {
    $body = @{accessCode=$code;studentName="테스트학생$number";grade=$grade;classNumber=$classNumber;studentNumber=$number} | ConvertTo-Json
    $entry = Invoke-RestMethod -Uri "$base/student/enter" -Method Post -ContentType 'application/json' -Body $body -SessionVariable cfSession
    $session = Invoke-RestMethod -Uri "$base/student/session" -Method Get -WebSession $cfSession
    if (-not $entry.ok -or -not $session.ok -or $entry.assessmentId -ne $session.assessmentId) {
        throw 'Entry/session mismatch'
    }
    return $entry
}
function Assert-Denied([string]$code,[int]$grade,[int]$classNumber,[int]$number) {
    $body = @{accessCode=$code;studentName="테스트학생$number";grade=$grade;classNumber=$classNumber;studentNumber=$number} | ConvertTo-Json
    $status=0
    try {
        Invoke-RestMethod -Uri "$base/student/enter" -Method Post -ContentType 'application/json' -Body $body | Out-Null
    } catch {
        if ($null -eq $_.Exception.Response) { throw }
        $status = [int]$_.Exception.Response.StatusCode
    }
    if ($status -notin @(403,409)) { throw "Expected denied; status=$status" }
    Write-Host "PASS: denied ($grade/$classNumber/$number) HTTP $status"
}
$m1 = Enter-Student 'LOCAL-MIDDLE-2026' 1 11 1
$m2 = Enter-Student 'LOCAL-MIDDLE-2026' 1 11 1
if ($m1.schoolType -ne 'MIDDLE' -or $m1.assessmentId -ne $m2.assessmentId) { throw 'Middle re-entry failed' }
Write-Host 'PASS: middle self-registration and re-entry'
$h = Enter-Student 'LOCAL-HIGH-2026' 1 11 2
if ($h.schoolType -ne 'HIGH') { throw 'High registration failed' }
Write-Host 'PASS: high self-registration'
Assert-Denied 'LOCAL-MIDDLE-2026' 1 12 1
Assert-Denied 'LOCAL-MIDDLE-2026' 1 11 36
Assert-Denied 'WRONG-CODE' 1 11 1
if ($IncludeClassAllocated) {
    $c = Enter-Student 'LOCAL-CLASS-2026' 1 11 3
    if ($c.schoolType -ne 'MIDDLE') { throw 'Class allocated entry failed' }
    Assert-Denied 'LOCAL-CLASS-2026' 1 1 1
    Assert-Denied 'LOCAL-CLASS-2026' 1 1 10
    Write-Host 'PASS: class allocated access'
}
Write-Host 'PASS: all requested tests' -ForegroundColor Green
