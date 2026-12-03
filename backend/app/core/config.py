"""Application configuration loaded from environment variables / .env."""
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Signature Studio"
    environment: str = "development"

    # Required. PostgreSQL only: postgresql+psycopg://user:pass@host:5432/dbname
    database_url: str

    # Required - intentionally no default so secrets are never hardcoded.
    secret_key: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    remember_me_expire_days: int = 7

    # Absolute base URL used for every image inside generated email HTML.
    public_base_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:5173"
    # Sub-path a reverse proxy publishes the app under (and strips), e.g. "/signature". Only used by /api/docs.
    root_path: str = ""

    upload_dir: str = "uploads"
    max_upload_mb: int = 5

    # Outgoing email for "Send email" (signature setup emails). Leave SMTP_HOST empty to
    # disable automatic sending; the app then offers to open the email in your mail app.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""  # e.g. "Casterly Signatures <signatures@casterly.com>"
    smtp_security: str = "starttls"  # starttls | ssl | none

    # nexusAuth employee sync. Signature Studio signs in to nexusAuth with this account
    # (role operator or admin) and copies its employees here. Leave NEXUSAUTH_URL empty to disable.
    nexusauth_url: str = ""  # e.g. http://127.0.0.1:8000
    nexusauth_email: str = ""
    nexusauth_password: str = ""
    nexusauth_sync_seconds: int = 30

    # Nexus Core alignment (03 Dec 2026, CAS-IT-SIG-2026-001), same model as Renew:
    # - CORE_SSO_ENABLED shows "Sign in with Nexus Core"; CORE_APP_CODE is this app's code in Core.
    # - LOCAL_LOGIN_ENABLED keeps the email/password form as a fallback until switch-over.
    # - CORE_CLIENT_ID / CORE_CLIENT_SECRET: Core service account used by the employee sync
    #   (replaces NEXUSAUTH_EMAIL / NEXUSAUTH_PASSWORD, which still work during the switch).
    # - CORE_WEBHOOK_SECRET: secret of Core's webhook subscription (employee.* events).
    core_base_url: str = ""  # defaults to NEXUSAUTH_URL when empty
    core_sso_enabled: bool = False
    core_app_code: str = "SIGNATURE"
    core_sso_timeout_seconds: float = 10.0
    local_login_enabled: bool = True
    core_client_id: str = ""
    core_client_secret: str = ""
    core_webhook_secret: str = ""

    @property
    def core_url(self) -> str:
        return (self.core_base_url or self.nexusauth_url).rstrip("/")

    @property
    def core_service_account(self) -> bool:
        return bool(self.core_client_id and self.core_client_secret)

    @property
    def nexus_enabled(self) -> bool:
        return bool(self.core_url and (self.core_service_account or (self.nexusauth_email and self.nexusauth_password)))

    @property
    def core_sso_active(self) -> bool:
        return bool(self.core_sso_enabled and self.core_url)

    @property
    def smtp_enabled(self) -> bool:
        return bool(self.smtp_host and (self.smtp_from or self.smtp_username))

    @field_validator("database_url")
    @classmethod
    def _postgres_only(cls, v: str) -> str:
        v = v.strip()
        # Plain postgresql:// / postgres:// would pick the psycopg2 driver, which isn't installed.
        for prefix in ("postgresql://", "postgres://"):
            if v.startswith(prefix):
                v = "postgresql+psycopg://" + v[len(prefix):]
        if not v.startswith("postgresql+psycopg://"):
            raise ValueError(
                "Signature Studio uses PostgreSQL only. Set DATABASE_URL to "
                "postgresql+psycopg://user:password@host:5432/signature_studio"
            )
        return v

    @field_validator("public_base_url")
    @classmethod
    def _public_base_url(cls, v: str) -> str:
        return v.rstrip("/")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
