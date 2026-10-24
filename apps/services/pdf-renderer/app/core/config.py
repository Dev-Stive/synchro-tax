"""
Rôle : Configuration pydantic-settings.

À implémenter :
  - class Settings(BaseSettings)
  - settings = Settings()

À respecter :
  - Lire depuis .env local du service ou variables d'env.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    service_hmac_secret: str = ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
