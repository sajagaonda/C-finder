-- STEP 07: Store the name shown on the assessment report.
-- Existing student rows are preserved; their name remains NULL until the next
-- successful student entry supplies it.
ALTER TABLE students
ADD COLUMN student_name TEXT
CHECK (
  student_name IS NULL OR
  (length(trim(student_name)) BETWEEN 1 AND 50)
);
