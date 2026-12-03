from fastapi import APIRouter, Depends

from app.api.dependencies import require_browser_protection
from app.api.routes import (
    admin,
    applications,
    catalog,
    checklists,
    cvs,
    home,
    matching,
    outreach,
    professors,
    profile,
    saved,
    strategy,
)

router = APIRouter(
    prefix="/api/v1",
    dependencies=[Depends(require_browser_protection)],
)
router.include_router(admin.router)
router.include_router(catalog.router)
router.include_router(professors.router)
router.include_router(home.router)
router.include_router(profile.router)
router.include_router(cvs.router)
router.include_router(matching.router)
router.include_router(applications.router)
router.include_router(outreach.router)
router.include_router(checklists.router)
router.include_router(saved.router)
router.include_router(strategy.router)
