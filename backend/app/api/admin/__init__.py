from fastapi import APIRouter

from . import auth, catalog, dashboard, enquiries, forms, media, pages, people, related, settings

router = APIRouter(prefix="/admin")
for module in (auth, dashboard, pages, media, enquiries, forms, settings, people, related, catalog):
    router.include_router(module.router)
