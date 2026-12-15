-- C-Finder v3.0.1 / LOCAL baseline. ISO UTC text for timestamps; YYYY-MM-DD for school dates.
CREATE TABLE schools (
 id TEXT PRIMARY KEY NOT NULL, neis_school_code TEXT NOT NULL, education_office_code TEXT NOT NULL,
 school_name TEXT NOT NULL, school_type TEXT NOT NULL CHECK(school_type IN ('MIDDLE','HIGH','OTHER')),
 region_sido_code TEXT, region_sigungu_code TEXT, status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE')),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(education_office_code,neis_school_code)
);
CREATE TABLE users (
 id TEXT PRIMARY KEY NOT NULL, login_id TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('ADMIN','TEACHER')), status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','DISABLED')), created_at TEXT NOT NULL
);
CREATE TABLE user_sessions (
 id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), token_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL, revoked_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX user_sessions_user ON user_sessions(user_id);
CREATE TABLE school_memberships (
 id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), school_id TEXT NOT NULL REFERENCES schools(id),
 access_scope TEXT NOT NULL CHECK(access_scope IN ('SCHOOL','CLASS')), started_at TEXT NOT NULL, ended_at TEXT,
 CHECK(ended_at IS NULL OR ended_at>started_at)
);
CREATE UNIQUE INDEX memberships_current ON school_memberships(user_id,school_id) WHERE ended_at IS NULL;
CREATE TABLE classes (
 id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id), academic_year INTEGER NOT NULL CHECK(academic_year BETWEEN 2000 AND 2200),
 grade INTEGER NOT NULL CHECK(grade BETWEEN 1 AND 3), class_number INTEGER NOT NULL CHECK(class_number>0),
 status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','CLOSED')), UNIQUE(school_id,academic_year,grade,class_number)
);
CREATE TABLE class_teacher_assignments (
 id TEXT PRIMARY KEY NOT NULL, membership_id TEXT NOT NULL REFERENCES school_memberships(id),
 class_id TEXT NOT NULL REFERENCES classes(id), assigned_at TEXT NOT NULL, ended_at TEXT,
 CHECK(ended_at IS NULL OR ended_at>assigned_at)
);
CREATE UNIQUE INDEX assignments_current ON class_teacher_assignments(membership_id,class_id) WHERE ended_at IS NULL;
CREATE TRIGGER assignments_school_insert BEFORE INSERT ON class_teacher_assignments BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM school_memberships m JOIN classes c ON c.school_id=m.school_id
 WHERE m.id=NEW.membership_id AND c.id=NEW.class_id) THEN RAISE(ABORT,'SCHOOL_MISMATCH') END;
END;
CREATE TRIGGER assignments_keys_immutable BEFORE UPDATE OF membership_id,class_id ON class_teacher_assignments
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TABLE students (
 id TEXT PRIMARY KEY NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE student_enrollments (
 id TEXT PRIMARY KEY NOT NULL, student_id TEXT NOT NULL REFERENCES students(id), class_id TEXT NOT NULL REFERENCES classes(id),
 student_number INTEGER NOT NULL CHECK(student_number>0), enrolled_at TEXT NOT NULL, withdrawn_at TEXT,
 CHECK(withdrawn_at IS NULL OR withdrawn_at>=enrolled_at)
);
CREATE UNIQUE INDEX enrollment_number_current ON student_enrollments(class_id,student_number) WHERE withdrawn_at IS NULL;
CREATE UNIQUE INDEX enrollment_student_current ON student_enrollments(class_id,student_id) WHERE withdrawn_at IS NULL;
CREATE INDEX enrollment_student ON student_enrollments(student_id);

CREATE TABLE assessment_forms (
 id TEXT PRIMARY KEY NOT NULL, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 school_type TEXT NOT NULL CHECK(school_type IN ('MIDDLE','HIGH'))
);
CREATE TABLE assessment_versions (
 id TEXT PRIMARY KEY NOT NULL, form_id TEXT NOT NULL REFERENCES assessment_forms(id), version TEXT NOT NULL,
 scoring_version TEXT NOT NULL, report_version TEXT NOT NULL, content_hash TEXT NOT NULL, question_count INTEGER NOT NULL CHECK(question_count>0),
 scoring_config_json TEXT NOT NULL CHECK(json_valid(scoring_config_json)), status TEXT NOT NULL CHECK(status IN ('DRAFT','PUBLISHED','RETIRED')),
 UNIQUE(form_id,version)
);
CREATE TABLE assessment_domains (
 id TEXT PRIMARY KEY NOT NULL, version_id TEXT NOT NULL REFERENCES assessment_versions(id), code TEXT NOT NULL, name TEXT NOT NULL,
 sort_order INTEGER NOT NULL, UNIQUE(version_id,code), UNIQUE(id,version_id)
);
CREATE TABLE assessment_factors (
 id TEXT PRIMARY KEY NOT NULL, version_id TEXT NOT NULL, domain_id TEXT NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL,
 sort_order INTEGER NOT NULL, FOREIGN KEY(domain_id,version_id) REFERENCES assessment_domains(id,version_id),
 UNIQUE(domain_id,code), UNIQUE(id,version_id)
);
CREATE TABLE assessment_questions (
 id TEXT PRIMARY KEY NOT NULL, version_id TEXT NOT NULL REFERENCES assessment_versions(id), factor_id TEXT NOT NULL,
 question_number INTEGER NOT NULL CHECK(question_number>0), question_text TEXT NOT NULL,
 response_type TEXT NOT NULL CHECK(response_type IN ('SINGLE_CHOICE','LIKERT')),
 min_value INTEGER NOT NULL, max_value INTEGER NOT NULL, is_scored INTEGER NOT NULL CHECK(is_scored IN (0,1)),
 FOREIGN KEY(factor_id,version_id) REFERENCES assessment_factors(id,version_id),
 CHECK(min_value<=max_value), UNIQUE(version_id,question_number)
);
CREATE TABLE assessment_question_options (
 id TEXT PRIMARY KEY NOT NULL, question_id TEXT NOT NULL REFERENCES assessment_questions(id), numeric_value INTEGER NOT NULL,
 option_label TEXT NOT NULL, UNIQUE(question_id,numeric_value)
);
CREATE TABLE question_riasec_mappings (
 question_id TEXT NOT NULL REFERENCES assessment_questions(id), riasec_code TEXT NOT NULL CHECK(riasec_code IN ('R','I','A','S','E','C')),
 position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 3), weight REAL NOT NULL CHECK(weight>=0),
 PRIMARY KEY(question_id,riasec_code), UNIQUE(question_id,position)
) WITHOUT ROWID;

CREATE TABLE contracts (
 id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id), contract_number TEXT NOT NULL UNIQUE,
 application_year INTEGER NOT NULL, contract_date TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('DRAFT','ACTIVE','CLOSED','CANCELLED')), CHECK(ends_at>starts_at)
);
CREATE INDEX contracts_school ON contracts(school_id,application_year);
CREATE TABLE contract_entitlements (
 id TEXT PRIMARY KEY NOT NULL, contract_id TEXT NOT NULL REFERENCES contracts(id),
 assessment_form_id TEXT NOT NULL REFERENCES assessment_forms(id), line_number INTEGER NOT NULL CHECK(line_number>0),
 quantity_limit INTEGER NOT NULL CHECK(quantity_limit>=0), used_quantity INTEGER NOT NULL DEFAULT 0 CHECK(used_quantity>=0 AND used_quantity<=quantity_limit),
 allocation_mode TEXT NOT NULL CHECK(allocation_mode IN ('SCHOOL_POOL','CLASS_ALLOCATED')),
 starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, CHECK(ends_at>starts_at), UNIQUE(contract_id,line_number)
);
CREATE TABLE contract_access_codes (
 id TEXT PRIMARY KEY NOT NULL, contract_id TEXT NOT NULL REFERENCES contracts(id), code_hash TEXT NOT NULL UNIQUE, code_hint TEXT NOT NULL,
 valid_from TEXT NOT NULL, valid_until TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('ACTIVE','REVOKED')), revoked_at TEXT,
 CHECK(valid_until>valid_from), CHECK((status='REVOKED')=(revoked_at IS NOT NULL))
);
CREATE UNIQUE INDEX access_codes_active ON contract_access_codes(contract_id) WHERE status='ACTIVE';
CREATE TABLE contract_class_allocations (
 id TEXT PRIMARY KEY NOT NULL, entitlement_id TEXT NOT NULL REFERENCES contract_entitlements(id), class_id TEXT NOT NULL REFERENCES classes(id),
 allocated_quantity INTEGER NOT NULL CHECK(allocated_quantity>=0),
 used_quantity INTEGER NOT NULL DEFAULT 0 CHECK(used_quantity>=0 AND used_quantity<=allocated_quantity), UNIQUE(entitlement_id,class_id)
);
CREATE TRIGGER allocation_insert BEFORE INSERT ON contract_class_allocations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM contract_entitlements e JOIN contracts c ON c.id=e.contract_id JOIN classes cl ON cl.school_id=c.school_id
 WHERE e.id=NEW.entitlement_id AND cl.id=NEW.class_id AND e.allocation_mode='CLASS_ALLOCATED'
 AND NEW.allocated_quantity+COALESCE((SELECT SUM(allocated_quantity) FROM contract_class_allocations WHERE entitlement_id=e.id),0)<=e.quantity_limit)
 THEN RAISE(ABORT,'INVALID_ALLOCATION') END;
END;
CREATE TRIGGER allocation_update BEFORE UPDATE OF allocated_quantity ON contract_class_allocations BEGIN
 SELECT CASE WHEN NEW.allocated_quantity+COALESCE((SELECT SUM(allocated_quantity) FROM contract_class_allocations WHERE entitlement_id=OLD.entitlement_id AND id<>OLD.id),0)>
 (SELECT quantity_limit FROM contract_entitlements WHERE id=OLD.entitlement_id) THEN RAISE(ABORT,'INVALID_ALLOCATION') END;
END;
CREATE TRIGGER allocation_keys BEFORE UPDATE OF entitlement_id,class_id ON contract_class_allocations
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER entitlement_limit BEFORE UPDATE OF quantity_limit,allocation_mode ON contract_entitlements BEGIN
 SELECT CASE WHEN NEW.quantity_limit<COALESCE((SELECT SUM(allocated_quantity) FROM contract_class_allocations WHERE entitlement_id=OLD.id),0)
 OR (NEW.allocation_mode<>OLD.allocation_mode AND EXISTS(SELECT 1 FROM contract_class_allocations WHERE entitlement_id=OLD.id))
 THEN RAISE(ABORT,'INVALID_ALLOCATION') END;
END;

CREATE TABLE assessments (
 id TEXT PRIMARY KEY NOT NULL, student_enrollment_id TEXT NOT NULL REFERENCES student_enrollments(id),
 entitlement_id TEXT NOT NULL REFERENCES contract_entitlements(id), access_code_id TEXT NOT NULL REFERENCES contract_access_codes(id),
 version_id TEXT NOT NULL REFERENCES assessment_versions(id), class_allocation_id TEXT REFERENCES contract_class_allocations(id),
 attempt_number INTEGER NOT NULL DEFAULT 1 CHECK(attempt_number=1),
 status TEXT NOT NULL CHECK(status IN ('IN_PROGRESS','COMPLETED','CANCELLED')),
 started_at TEXT NOT NULL, completed_at TEXT,
 CHECK((status='COMPLETED')=(completed_at IS NOT NULL)), UNIQUE(student_enrollment_id,entitlement_id,attempt_number)
);
CREATE INDEX assessments_entitlement ON assessments(entitlement_id,status);
CREATE INDEX assessments_enrollment ON assessments(student_enrollment_id,status);
CREATE TRIGGER assessment_insert BEFORE INSERT ON assessments BEGIN
 SELECT CASE WHEN NEW.status<>'IN_PROGRESS' OR NOT EXISTS(
 SELECT 1 FROM student_enrollments se JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id
 JOIN contract_entitlements e ON e.id=NEW.entitlement_id JOIN contracts c ON c.id=e.contract_id AND c.school_id=cl.school_id
 JOIN contract_access_codes ac ON ac.id=NEW.access_code_id AND ac.contract_id=c.id
 JOIN assessment_versions v ON v.id=NEW.version_id AND v.form_id=e.assessment_form_id
 JOIN assessment_forms f ON f.id=v.form_id AND f.school_type=s.school_type
 WHERE se.id=NEW.student_enrollment_id AND se.withdrawn_at IS NULL AND cl.status='ACTIVE' AND s.status='ACTIVE'
 AND c.status='ACTIVE' AND ac.status='ACTIVE' AND v.status='PUBLISHED'
 AND NEW.started_at>=c.starts_at AND NEW.started_at<c.ends_at AND NEW.started_at>=e.starts_at AND NEW.started_at<e.ends_at
 AND NEW.started_at>=ac.valid_from AND NEW.started_at<ac.valid_until
 AND ((e.allocation_mode='SCHOOL_POOL' AND NEW.class_allocation_id IS NULL)
 OR (e.allocation_mode='CLASS_ALLOCATED' AND EXISTS(SELECT 1 FROM contract_class_allocations ca WHERE ca.id=NEW.class_allocation_id AND ca.entitlement_id=e.id AND ca.class_id=cl.id)))
 ) THEN RAISE(ABORT,'INVALID_ASSESSMENT_SCOPE') END;
END;
CREATE TRIGGER assessment_keys BEFORE UPDATE OF student_enrollment_id,entitlement_id,access_code_id,version_id,class_allocation_id,attempt_number ON assessments
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TABLE assessment_sessions (
 id TEXT PRIMARY KEY NOT NULL, assessment_id TEXT NOT NULL REFERENCES assessments(id), token_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL, revoked_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX assessment_sessions_assessment ON assessment_sessions(assessment_id);
CREATE TABLE assessment_responses (
 assessment_id TEXT PRIMARY KEY NOT NULL REFERENCES assessments(id), revision INTEGER NOT NULL CHECK(revision>=1),
 answers_json TEXT NOT NULL CHECK(json_valid(answers_json) AND json_type(answers_json)='array'),
 answers_hash TEXT NOT NULL, current_page INTEGER NOT NULL CHECK(current_page>=0), updated_at TEXT NOT NULL
);
CREATE TABLE assessment_results (
 id TEXT PRIMARY KEY NOT NULL, assessment_id TEXT NOT NULL UNIQUE REFERENCES assessments(id),
 response_revision INTEGER NOT NULL, answers_hash TEXT NOT NULL, final_riasec_code TEXT NOT NULL CHECK(length(final_riasec_code)=2 AND substr(final_riasec_code,1,1) IN ('R','I','A','S','E','C') AND substr(final_riasec_code,2,1) IN ('R','I','A','S','E','C') AND substr(final_riasec_code,1,1)<>substr(final_riasec_code,2,1)),
 factor_scores_json TEXT NOT NULL CHECK(json_valid(factor_scores_json) AND json_type(factor_scores_json)='array'),
 riasec_scores_json TEXT NOT NULL CHECK(json_valid(riasec_scores_json) AND json_type(riasec_scores_json)='array'),
 summary_json TEXT NOT NULL CHECK(json_valid(summary_json)), calculated_at TEXT NOT NULL
);
CREATE TABLE contract_usage (
 id TEXT PRIMARY KEY NOT NULL, assessment_id TEXT NOT NULL UNIQUE REFERENCES assessments(id),
 consumed_at TEXT NOT NULL
);
CREATE TABLE audit_logs (
 id TEXT PRIMARY KEY NOT NULL, actor_user_id TEXT REFERENCES users(id), school_id TEXT REFERENCES schools(id),
 action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT, detail_json TEXT CHECK(detail_json IS NULL OR json_valid(detail_json)),
 created_at TEXT NOT NULL
);
CREATE INDEX audit_school_time ON audit_logs(school_id,created_at);

-- Application supplies server-generated UTC timestamps, canonical arrays and hashes.
CREATE TRIGGER response_insert_guard BEFORE INSERT ON assessment_responses BEGIN
 SELECT CASE WHEN (SELECT status FROM assessments WHERE id=NEW.assessment_id)<>'IN_PROGRESS' THEN RAISE(ABORT,'ASSESSMENT_LOCKED') END;
END;
CREATE TRIGGER response_update_guard BEFORE UPDATE ON assessment_responses BEGIN
 SELECT CASE WHEN NEW.assessment_id<>OLD.assessment_id OR NEW.revision<>OLD.revision+1 OR (SELECT status FROM assessments WHERE id=OLD.assessment_id)<>'IN_PROGRESS'
 THEN RAISE(ABORT,'ASSESSMENT_LOCKED_OR_REVISION') END;
END;
CREATE TRIGGER response_delete_guard BEFORE DELETE ON assessment_responses WHEN (SELECT status FROM assessments WHERE id=OLD.assessment_id)='COMPLETED'
 BEGIN SELECT RAISE(ABORT,'RETENTION_WORKFLOW_REQUIRED'); END;

-- A result insertion is the only normal finalization operation; validates latest raw response, quota, scope.
CREATE TRIGGER result_guard BEFORE INSERT ON assessment_results BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM assessments a JOIN assessment_responses r ON r.assessment_id=a.id
 JOIN assessment_versions v ON v.id=a.version_id JOIN student_enrollments se ON se.id=a.student_enrollment_id
 JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id
 JOIN contract_entitlements e ON e.id=a.entitlement_id JOIN contracts c ON c.id=e.contract_id AND c.school_id=cl.school_id
 JOIN contract_access_codes ac ON ac.id=a.access_code_id AND ac.contract_id=c.id
 WHERE a.id=NEW.assessment_id AND a.status='IN_PROGRESS' AND r.revision=NEW.response_revision AND r.answers_hash=NEW.answers_hash
 AND json_array_length(r.answers_json)=v.question_count AND v.status IN ('PUBLISHED','RETIRED')
 AND c.status='ACTIVE' AND s.status='ACTIVE' AND cl.status='ACTIVE' AND se.withdrawn_at IS NULL AND ac.status='ACTIVE'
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
CREATE TRIGGER result_finalize AFTER INSERT ON assessment_results BEGIN
 UPDATE contract_entitlements SET used_quantity=used_quantity+1 WHERE id=(SELECT entitlement_id FROM assessments WHERE id=NEW.assessment_id);
 UPDATE contract_class_allocations SET used_quantity=used_quantity+1 WHERE id=(SELECT class_allocation_id FROM assessments WHERE id=NEW.assessment_id);
 INSERT INTO contract_usage(id,assessment_id,consumed_at) VALUES(NEW.assessment_id,NEW.assessment_id,NEW.calculated_at);
 UPDATE assessments SET status='COMPLETED',completed_at=NEW.calculated_at WHERE id=NEW.assessment_id;
END;
CREATE TRIGGER assessment_status_guard BEFORE UPDATE OF status ON assessments BEGIN
 SELECT CASE WHEN OLD.status<>'IN_PROGRESS' OR NEW.status NOT IN ('COMPLETED','CANCELLED') OR
 (NEW.status='COMPLETED' AND NOT EXISTS(SELECT 1 FROM assessment_results WHERE assessment_id=OLD.id))
 THEN RAISE(ABORT,'INVALID_STATUS_TRANSITION') END;
END;
CREATE TRIGGER result_update_guard BEFORE UPDATE ON assessment_results BEGIN SELECT RAISE(ABORT,'IMMUTABLE_RESULT'); END;
CREATE TRIGGER result_delete_guard BEFORE DELETE ON assessment_results BEGIN SELECT RAISE(ABORT,'RETENTION_WORKFLOW_REQUIRED'); END;
CREATE TRIGGER usage_update_guard BEFORE UPDATE ON contract_usage BEGIN SELECT RAISE(ABORT,'IMMUTABLE_USAGE'); END;
CREATE TRIGGER usage_delete_guard BEFORE DELETE ON contract_usage BEGIN SELECT RAISE(ABORT,'RETENTION_WORKFLOW_REQUIRED'); END;

-- Read-only analytical projections; filter school/date/version BEFORE expanding arrays.
CREATE VIEW v_assessment_response_items AS
 SELECT a.id AS assessment_id,a.version_id,q.id AS question_id,q.question_number,CAST(j.value AS INTEGER) AS numeric_value
 FROM assessments a JOIN assessment_responses r ON r.assessment_id=a.id JOIN json_each(r.answers_json) j
 JOIN assessment_questions q ON q.version_id=a.version_id AND q.question_number=CAST(j.key AS INTEGER)+1
 WHERE a.status='COMPLETED';
CREATE VIEW v_assessment_factor_scores AS
 SELECT r.assessment_id,json_extract(j.value,'$.factorId') AS factor_id,json_extract(j.value,'$.total') AS total_score,
 json_extract(j.value,'$.count') AS item_count,json_extract(j.value,'$.avg') AS average_score
 FROM assessment_results r JOIN json_each(r.factor_scores_json) j;
CREATE VIEW v_assessment_riasec_scores AS
 SELECT r.assessment_id,json_extract(j.value,'$.code') AS riasec_code,json_extract(j.value,'$.total') AS total_score,
 json_extract(j.value,'$.high') AS high_count,CAST(j.key AS INTEGER)+1 AS rank
 FROM assessment_results r JOIN json_each(r.riasec_scores_json) j;

CREATE TRIGGER assessment_domains_insert_draft BEFORE INSERT ON assessment_domains WHEN (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_domains_update_draft BEFORE UPDATE ON assessment_domains WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' OR (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_domains_delete_draft BEFORE DELETE ON assessment_domains WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_factors_insert_draft BEFORE INSERT ON assessment_factors WHEN (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_factors_update_draft BEFORE UPDATE ON assessment_factors WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' OR (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_factors_delete_draft BEFORE DELETE ON assessment_factors WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_questions_insert_draft BEFORE INSERT ON assessment_questions WHEN (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_questions_update_draft BEFORE UPDATE ON assessment_questions WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' OR (SELECT status FROM assessment_versions WHERE id=NEW.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_questions_delete_draft BEFORE DELETE ON assessment_questions WHEN (SELECT status FROM assessment_versions WHERE id=OLD.version_id)<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_question_options_insert_draft BEFORE INSERT ON assessment_question_options WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=NEW.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_question_options_update_draft BEFORE UPDATE ON assessment_question_options WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=OLD.question_id))<>'DRAFT' OR (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=NEW.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER assessment_question_options_delete_draft BEFORE DELETE ON assessment_question_options WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=OLD.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER question_riasec_mappings_insert_draft BEFORE INSERT ON question_riasec_mappings WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=NEW.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER question_riasec_mappings_update_draft BEFORE UPDATE ON question_riasec_mappings WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=OLD.question_id))<>'DRAFT' OR (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=NEW.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER question_riasec_mappings_delete_draft BEFORE DELETE ON question_riasec_mappings WHEN (SELECT status FROM assessment_versions WHERE id=(SELECT version_id FROM assessment_questions WHERE id=OLD.question_id))<>'DRAFT' BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;

CREATE TRIGGER version_immutable BEFORE UPDATE ON assessment_versions WHEN OLD.status<>'DRAFT' AND
 (NEW.id<>OLD.id OR NEW.form_id<>OLD.form_id OR NEW.version<>OLD.version OR NEW.scoring_version<>OLD.scoring_version OR NEW.report_version<>OLD.report_version OR NEW.content_hash<>OLD.content_hash OR NEW.question_count<>OLD.question_count OR NEW.scoring_config_json<>OLD.scoring_config_json OR NOT (OLD.status='PUBLISHED' AND NEW.status='RETIRED'))
 BEGIN SELECT RAISE(ABORT,'VERSION_LOCKED'); END;
CREATE TRIGGER version_publish BEFORE UPDATE OF status ON assessment_versions WHEN NEW.status='PUBLISHED' BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM assessment_questions WHERE version_id=NEW.id)<>NEW.question_count OR
 (SELECT min(question_number) FROM assessment_questions WHERE version_id=NEW.id)<>1 OR
 (SELECT max(question_number) FROM assessment_questions WHERE version_id=NEW.id)<>NEW.question_count
 THEN RAISE(ABORT,'INVALID_VERSION') END;
END;

CREATE TRIGGER usage_insert_guard BEFORE INSERT ON contract_usage BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM assessments a JOIN assessment_results r ON r.assessment_id=a.id
 WHERE a.id=NEW.assessment_id AND a.status='IN_PROGRESS' AND r.calculated_at=NEW.consumed_at)
 THEN RAISE(ABORT,'USAGE_REQUIRES_RESULT') END;
END;
CREATE TRIGGER version_insert_draft BEFORE INSERT ON assessment_versions WHEN NEW.status<>'DRAFT'
 BEGIN SELECT RAISE(ABORT,'VERSION_MUST_START_DRAFT'); END;
CREATE TRIGGER membership_keys BEFORE UPDATE OF user_id,school_id ON school_memberships
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER class_keys BEFORE UPDATE OF school_id,academic_year,grade,class_number ON classes
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER enrollment_keys BEFORE UPDATE OF student_id,class_id,student_number ON student_enrollments
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER contract_school_key BEFORE UPDATE OF school_id ON contracts
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER entitlement_keys BEFORE UPDATE OF contract_id,assessment_form_id ON contract_entitlements
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER code_contract_key BEFORE UPDATE OF contract_id ON contract_access_codes
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER form_type_key BEFORE UPDATE OF school_type,code ON assessment_forms
 BEGIN SELECT RAISE(ABORT,'IMMUTABLE_KEYS'); END;
CREATE TRIGGER result_grade_guard BEFORE INSERT ON assessment_results BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM assessments a JOIN student_enrollments se ON se.id=a.student_enrollment_id
 JOIN classes cl ON cl.id=se.class_id JOIN assessment_responses r ON r.assessment_id=a.id
 WHERE a.id=NEW.assessment_id AND json_extract(r.answers_json,'$[0]')=cl.grade)
 THEN RAISE(ABORT,'GRADE_MISMATCH') END;
END;
