from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.database.models import UserRole
from app.core.responses import ORMModel
from app.modules.employees.schemas.employee import EmployeeRead


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)
    remember_me: bool = False


class UserRead(ORMModel):
    id: int
    email: str
    role: UserRole
    is_active: bool


class MeResponse(BaseModel):
    user: UserRead
    employee: EmployeeRead | None = None


class LoginResponse(MeResponse):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime


class AuthOptions(BaseModel):
    """Which sign-in methods the login page offers (public)."""
    core_sso_enabled: bool
    core_login_url: str | None = None
    core_app_code: str
    local_login_enabled: bool


class SsoExchangeRequest(BaseModel):
    code: str = Field(min_length=8, max_length=512)
    code_verifier: str = Field(min_length=43, max_length=128)
    redirect_uri: str = Field(min_length=8, max_length=500)
