from sqlalchemy import event
from sqlalchemy.orm import Session
from .files import FolderFile, File

@event.listens_for(FolderFile, "after-delete")
def decrease_ref_count(mapper, connection, target):
    files_table = File.__table__

    result = connection.execute(
        files_table.update()
        .where(files_table.c.id == target.file_id)
        .values(ref_count=files_table.c.ref_count-1)
        .returning(files_table.c.ref_count)
    ).fetchone()

    if result and result.ref_count <= 0:
        connection.execute(
            files_table.delete().where(files_table.c.id == target.file_id)
        )