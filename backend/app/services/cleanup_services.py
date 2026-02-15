from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.models import PendingDeletes, File
from app.utils.s3_utils import delete_object

def run_deferred_cleanup(db:Session, grace: int = 48):
    threshold = datetime.now(timezone.utc) - timedelta(hours=grace)
    candidates =  db.query(PendingDeletes).filter(PendingDeletes.marked_at <= threshold).all()

    for entry in candidates:
        file = db.query(File).filter(File.id == entry.file_id).first()

        if file and file.ref_count <= 0:
            try:
                delete_object(file.s3_key)
                db.delete(file)
            except Exception as e:
                print(f"Cleanup failed for {file.s3_key}: {e}")
        else:
            db.delete(entry)
            
    db.commit()