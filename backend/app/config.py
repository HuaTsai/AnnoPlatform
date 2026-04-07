from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://annoplatform:annoplatform_dev@db:5432/annoplatform"
    secret_key: str = "change-me-in-production"
    storage_path: str = "/app/storage"
    access_token_expire_minutes: int = 1440  # 24 hours


settings = Settings()
