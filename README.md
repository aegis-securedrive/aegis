## Installation
Requires Docker

Build and Run:
```bash
docker-compose up -d --build
```
Migrate Database: (Ignore if you did not make changes)
```bash
docker-compose exec backend alembic revision --autogenerate -m "<message>"
```
Upgrade Database:
```bash
docker-compose exec backend alembic upgrade head
```
Close all containers:
```bash
docker-compose down
```