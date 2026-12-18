-- ============================================================
-- 010: Fix two row-level security policies
-- ============================================================

-- ── 1. stem_weights: writes were open to every logged-in user ──
-- Migration 005 named its write policy "Admin can manage stem_weights" but
-- gave it USING (true) / WITH CHECK (true), with no role check, so any
-- employee could insert, change or delete stem weights (and so change
-- every quote's stem cost). Replace it with the admin-only pattern every
-- other pricing table uses (migration 002). Reads stay open to all.

-- Every DROP below uses IF EXISTS so the file can be run again safely.
DROP POLICY IF EXISTS "Admin can manage stem_weights" ON stem_weights;
DROP POLICY IF EXISTS "stem_weights_admin_write" ON stem_weights;
DROP POLICY IF EXISTS "stem_weights_admin_update" ON stem_weights;
DROP POLICY IF EXISTS "stem_weights_admin_delete" ON stem_weights;

CREATE POLICY "stem_weights_admin_write" ON stem_weights FOR INSERT
  WITH CHECK (get_user_role() = 'admin');
CREATE POLICY "stem_weights_admin_update" ON stem_weights FOR UPDATE
  USING (get_user_role() = 'admin');
CREATE POLICY "stem_weights_admin_delete" ON stem_weights FOR DELETE
  USING (get_user_role() = 'admin');

-- ── 2. quotes: admins could not change a quote's status ──
-- The old policy was
--   USING ((created_by = auth.uid() OR admin) AND status = 'draft')
-- with no WITH CHECK, so Postgres applied the same condition to the NEW
-- row as well. That meant:
--   * draft → sent/approved/rejected failed (new row isn't 'draft');
--   * any change to a non-draft quote matched zero rows, which Supabase
--     reports as success, so the admin page said "Status updated" while
--     nothing changed.
-- New rule: an employee can still only touch their own draft quotes and
-- must leave them as drafts (unchanged behaviour); an admin can update any
-- quote, including moving it between statuses.

DROP POLICY IF EXISTS "quotes_update" ON quotes;

CREATE POLICY "quotes_update" ON quotes FOR UPDATE
  USING (
    (created_by = auth.uid() AND status = 'draft')
    OR get_user_role() = 'admin'
  )
  WITH CHECK (
    (created_by = auth.uid() AND status = 'draft')
    OR get_user_role() = 'admin'
  );
