"""Administrator API: users, catalog and home-page content."""

from fastapi import APIRouter

from app.api.routes.admin import catalog, content, users

router = APIRouter()
router.include_router(users.router)
router.include_router(catalog.router)
router.include_router(content.router)
