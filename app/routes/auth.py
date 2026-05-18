from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..schemas import LoginRequest, RegisterRequest, TokenResponse, UserOut
from ..services.auth_service import authenticate_user, register_user

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=UserOut)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    return register_user(db, username=payload.username, password=payload.password, role=payload.role)


@router.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return TokenResponse(access_token=authenticate_user(db, username=payload.username, password=payload.password))


@router.get("/me", response_model=UserOut)
def me(current=Depends(get_current_user)):
    return current

