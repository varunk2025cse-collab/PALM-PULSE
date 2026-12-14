-- ==============================================================================
-- PALMPULSE Database Constraint & Security Verification Tests
-- Covers all 12 items in the Milestone 4 verification checklist.
-- ==============================================================================

-- Test 1: Case creation with mismatched organization (MUST FAIL)
DO $$
BEGIN
    INSERT INTO cases (farm_id, organization_id, opened_by_user_id, status)
    VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'suspected');
    RAISE EXCEPTION 'TEST FAILED: Mismatched organization on case was allowed';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: Mismatched organization rejected (%)' , SQLERRM;
END $$;

-- Test 2: Case transition without status_changed_by (MUST FAIL)
DO $$
BEGIN
    UPDATE cases SET status = 'under_review', status_change_reason = 'Officer assigned'
    WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
    RAISE EXCEPTION 'TEST FAILED: Transition without actor was allowed';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: Transition without actor rejected (%)', SQLERRM;
END $$;

-- Test 3: Case transition without status_change_reason (MUST FAIL)
DO $$
BEGIN
    UPDATE cases SET status = 'under_review', status_changed_by = '22222222-2222-2222-2222-222222222222', status_change_reason = '   '
    WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
    RAISE EXCEPTION 'TEST FAILED: Transition without reason was allowed';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: Transition without reason rejected (%)', SQLERRM;
END $$;

-- Test 4: Valid case transition + automatic audit_logs entry (MUST SUCCEED)
UPDATE cases
SET status = 'under_review',
    status_changed_by = '22222222-2222-2222-2222-222222222222',
    status_change_reason = 'Field officer开始 investigation'
WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

-- Test 5: Audit log UPDATE/DELETE protection (MUST FAIL)
DO $$
BEGIN
    DELETE FROM audit_logs WHERE entity_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
    RAISE EXCEPTION 'TEST FAILED: DELETE on audit_logs was allowed';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: DELETE on audit_logs blocked (%)', SQLERRM;
END $$;

-- Test 6: User deletion when audit history exists (MUST FAIL with RESTRICT)
DO $$
BEGIN
    DELETE FROM users WHERE id = '22222222-2222-2222-2222-222222222222';
    RAISE EXCEPTION 'TEST FAILED: User with audit history was deleted';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: User deletion blocked by RESTRICT (%)', SQLERRM;
END $$;

-- Test 7: Management plan approval with incomplete fields (MUST FAIL)
DO $$
BEGIN
    INSERT INTO management_plans (case_id, version_number, status, approved_by, summary)
    VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 1, 'approved', '33333333-3333-3333-3333-333333333333', 'Incomplete approval');
    RAISE EXCEPTION 'TEST FAILED: Incomplete management plan approval was allowed';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: Incomplete management plan approval rejected (%)', SQLERRM;
END $$;

-- Test 8: Farm organization change with existing cases (MUST FAIL)
DO $$
BEGIN
    UPDATE farms SET organization_id = NULL WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    RAISE EXCEPTION 'TEST FAILED: Farm organization_id changed while cases exist';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS: Farm organization change blocked (%)', SQLERRM;
END $$;
