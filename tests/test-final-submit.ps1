param(
  [string]$AccessCode = "LOCAL-MIDDLE-2026",
  [int]$Grade = 1,
  [int]$ClassNumber = 11,
  [int]$StudentNumber = 20,
  [string]$StudentName = "테스트학생"
)
$ErrorActionPreference = "Stop"
$base = "http://localhost:8787/api/v1"
Write-Host "LOCAL ONLY: this test completes one actual local assessment and consumes 1 local quota."
Write-Host "Use an unused student number. Do not run against DEV/PROD."
$body = @{accessCode=$AccessCode;studentName=$StudentName;grade=$Grade;classNumber=$ClassNumber;studentNumber=$StudentNumber} | ConvertTo-Json
$entry = Invoke-RestMethod -Uri "$base/student/enter" -Method Post -ContentType "application/json" -Body $body -SessionVariable cfSession
$bootstrap = Invoke-RestMethod -Uri "$base/assessment/bootstrap" -Method Get -WebSession $cfSession
if ($bootstrap.questions.Count -ne 64) { throw "Expected 64 questions" }
$answers = @($bootstrap.questions | ForEach-Object { [int]$_.minValue })
$answers[0]=$Grade
$answers[3]=1
$answers[4]=2
$answers[5]=3
for($i=6;$i -lt 64;$i++){ $answers[$i]=(($i-6)%6)+1 }
$payload = @{assessmentId=$entry.assessmentId;answers=$answers;expectedRevision=$bootstrap.draft.revision} | ConvertTo-Json -Depth 6 -Compress
$done = Invoke-RestMethod -Uri "$base/assessment/submit" -Method Post -ContentType "application/json" -Body $payload -WebSession $cfSession
$again = Invoke-RestMethod -Uri "$base/assessment/submit" -Method Post -ContentType "application/json" -Body $payload -WebSession $cfSession
$result = Invoke-RestMethod -Uri "$base/assessment/result" -Method Get -WebSession $cfSession
if (!$done.ok -or !$again.ok -or !$result.ok) { throw "Submit/result API failed" }
if ($done.result.assessmentId -ne $entry.assessmentId -or $again.result.assessmentId -ne $entry.assessmentId -or $result.result.assessmentId -ne $entry.assessmentId) { throw "Assessment identity mismatch" }
if ($done.result.revision -ne $again.result.revision -or $done.result.revision -ne $result.result.revision) { throw "Revision changed on retry" }
if ($done.result.finalCode -ne $result.result.finalCode -or $result.result.answers.Count -ne 64 -or $result.result.riasecScores.Count -ne 6) { throw "Unexpected result" }
$state = Invoke-RestMethod -Uri "$base/student/session" -Method Get -WebSession $cfSession
if ($state.status -ne "COMPLETED") { throw "Assessment not completed" }
Write-Host "PASS: submit, duplicate retry, result query and COMPLETED status"
[pscustomobject]@{assessmentId=$entry.assessmentId;studentName=$result.result.studentName;schoolType=$entry.schoolType;finalCode=$result.result.finalCode;revision=$result.result.revision;answerCount=$result.result.answers.Count;status=$state.status} | Format-List
Write-Host "Verify exactly one contract_usage record and the increment of used_quantity in DBeaver."
# Close the test session so its cookie cannot be reused.
Invoke-RestMethod -Uri "$base/student/logout" -Method Post -WebSession $cfSession | Out-Null
