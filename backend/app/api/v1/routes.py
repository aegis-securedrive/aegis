from fastapi import APIRouter
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.files import router as files_router
from app.api.v1.endpoints.folders import router as folders_router
from app.api.v1.endpoints.sharing import router as sharing_router
routers = APIRouter()
router_list = [auth_router, files_router, folders_router, sharing_router]

for router in router_list:
    routers.include_router(router, tags=["v1"])