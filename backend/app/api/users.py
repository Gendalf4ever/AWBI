from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.models import get_db, User
from app.core.security import get_password_hash
from app.api.auth import require_master

router = APIRouter(prefix="/api/users", tags=["Users Management"])

class OperatorCreate(BaseModel):
    username: str = Field(min_length=2, max_length=50)
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=2, max_length=100)
    

class OperatorOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    is_active: bool
    
    class Config:
        from_attributes = True
        
        
@router.get("/", response_model=list[OperatorOut])
def list_operators(
  master: User = Depends(require_master),
  db: Session = Depends(get_db)  
):
    return db.query(User).filter(User.role == "operator").order_by(User.id.asc()).all()


@router.post("/", response_model=OperatorOut)
def create_operator(
    data: OperatorCreate,
    master: User = Depends(require_master),
    db: Session = Depends(get_db)
):
    login = data.username.strip().lower()
    existing = db.query(User).filter(User.username == login).first()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким логином уже существует")
    
    new_user = User(
        username=login,
        full_name = data.full_name.strip(),
        password_hash=get_password_hash(data.password),
        role="operator",
        location_id=None,
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.patch("/{user_id}/toggle_active", response_model=OperatorOut)
def toggle_operator_active(
    user_id: int,
    master: User = Depends(require_master),
    db: Session = Depends(get_db)
):
    op =db.query(User).filter(User.id == user_id, User.role == "operator").first()
    if not op:
        raise HTTPException(status_code=404, detail="Оператор не найден")
    
    op.is_active = not op.is_active
    db.commit()
    db.refresh(op)
    return op