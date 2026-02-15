from apscheduler.schedulers.background import BackgroundScheduler
from app.services.cleanup_services import run_deferred_cleanup
from app.core.database import SessionLocal

scheduler = BackgroundScheduler()

def scheduled_cleanup_job():
    db = SessionLocal()
    run_deferred_cleanup(db, grace_hours=48)

def start_scheduler():
    if not scheduler.get_job('daily_s3_cleanup'):
        scheduler.add_job(
            scheduled_cleanup_job, 
            'cron', 
            hour=3, 
            minute=0, 
            id='daily_s3_cleanup'
        )
    
    if not scheduler.running:
        scheduler.start()
    return scheduler