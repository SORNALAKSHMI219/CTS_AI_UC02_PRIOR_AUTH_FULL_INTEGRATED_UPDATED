from fastapi import APIRouter
from app.services.extraction_service import extraction_service

router = APIRouter(
    prefix="/extraction",
    tags=["extraction"]
)


@router.post("/extract")
async def extract(payload: dict):
    return extraction_service.extract(payload)


@router.post("/preview")
async def preview(payload: dict):
    return extraction_service.preview(payload)
