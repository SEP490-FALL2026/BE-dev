BEGIN;

ALTER TABLE usage_imports
    ADD COLUMN workspace_id UUID,
    ADD CONSTRAINT usage_imports_workspace_id_fkey
        FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX usage_imports_source_id_workspace_id_status_idx ON usage_imports(source_id, workspace_id, status);

COMMIT;
