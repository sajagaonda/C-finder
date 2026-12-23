-- 0007: 학교 사용 중지 시 신규 인증은 차단하되, 이미 발급된 진행 중 검사 세션은 완료할 수 있도록 허용.
-- assessment_insert 트리거와 학생 인증 API는 학교 ACTIVE 여부를 계속 확인하므로 신규 검사는 차단됩니다.
-- 기존 IN_PROGRESS 세션의 결과 저장만 학교 INACTIVE 상태에서도 허용합니다.
DROP TRIGGER IF EXISTS result_guard;

CREATE TRIGGER result_guard BEFORE INSERT ON assessment_results BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM assessments a JOIN assessment_responses r ON r.assessment_id=a.id
 JOIN assessment_versions v ON v.id=a.version_id JOIN student_enrollments se ON se.id=a.student_enrollment_id
 JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id
 JOIN contract_entitlements e ON e.id=a.entitlement_id JOIN contracts c ON c.id=e.contract_id AND c.school_id=cl.school_id
 JOIN contract_access_codes ac ON ac.id=a.access_code_id AND ac.contract_id=c.id
 WHERE a.id=NEW.assessment_id AND a.status='IN_PROGRESS' AND r.revision=NEW.response_revision AND r.answers_hash=NEW.answers_hash
 AND json_array_length(r.answers_json)=v.question_count AND v.status IN ('PUBLISHED','RETIRED')
 AND c.status='ACTIVE' AND cl.status='ACTIVE' AND se.withdrawn_at IS NULL AND ac.status='ACTIVE'
 AND NEW.calculated_at>=c.starts_at AND NEW.calculated_at<c.ends_at AND NEW.calculated_at>=e.starts_at AND NEW.calculated_at<e.ends_at
 AND NEW.calculated_at>=ac.valid_from AND NEW.calculated_at<ac.valid_until
 AND ((e.allocation_mode='SCHOOL_POOL' AND a.class_allocation_id IS NULL) OR
 (e.allocation_mode='CLASS_ALLOCATED' AND EXISTS(SELECT 1 FROM contract_class_allocations ca WHERE ca.id=a.class_allocation_id AND ca.entitlement_id=e.id AND ca.class_id=cl.id)))
 ) THEN RAISE(ABORT,'INVALID_COMPLETION') END;
 SELECT CASE WHEN EXISTS(
 SELECT 1 FROM assessment_responses r JOIN assessments a ON a.id=r.assessment_id
 JOIN assessment_questions q ON q.version_id=a.version_id
 WHERE a.id=NEW.assessment_id AND (json_type(r.answers_json,'$['||(q.question_number-1)||']') IS NOT 'integer'
 OR json_extract(r.answers_json,'$['||(q.question_number-1)||']') NOT BETWEEN q.min_value AND q.max_value))
 THEN RAISE(ABORT,'INVALID_ANSWERS') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM assessment_responses r WHERE r.assessment_id=NEW.assessment_id AND
 (json_extract(r.answers_json,'$[3]')=json_extract(r.answers_json,'$[4]') OR json_extract(r.answers_json,'$[3]')=json_extract(r.answers_json,'$[5]') OR json_extract(r.answers_json,'$[4]')=json_extract(r.answers_json,'$[5]')))
 THEN RAISE(ABORT,'DUPLICATE_SUBJECT') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM assessments a JOIN contract_entitlements e ON e.id=a.entitlement_id
 LEFT JOIN contract_class_allocations ca ON ca.id=a.class_allocation_id WHERE a.id=NEW.assessment_id AND e.used_quantity<e.quantity_limit
 AND (a.class_allocation_id IS NULL OR ca.used_quantity<ca.allocated_quantity)) THEN RAISE(ABORT,'QUOTA_EXHAUSTED') END;
END;
