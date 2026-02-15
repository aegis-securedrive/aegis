CREATE OR REPLACE FUNCTION handle_deferred_deletion()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE files
    SET ref_count = ref_count - 1
    WHERE id = OLD.file_id;

    IF EXISTS (
        SELECT 1 FROM files
        WHERE id = OLD.file_id AND ref_count <= 0
    ) THEN
        INSERT INTO pending_deletions (id, file_id, marked_at)
        VALUES (gen_random_uuid(), OLD.file_id, now())
        ON CONFLICT DO NOTHING;
    END IF;

    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_delete_folder_file ON folder_files;

CREATE TRIGGER trigger_delete_folder_file
AFTER DELETE ON folder_files
FOR EACH ROW
EXECUTE FUNCTION handle_deferred_deletion();
