import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

BASE_DIR = Path(__file__).resolve().parent

class Settings(BaseSettings):
    google_api_key: str = Field(default="", validation_alias="GOOGLE_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash", validation_alias="GEMINI_MODEL")
    embedding_model: str = Field(default="models/gemini-embedding-001", validation_alias="EMBEDDING_MODEL")
    kixora_api_url: str = Field(default="http://localhost:3001", validation_alias="KIXORA_API_URL")
    internal_api_secret: str = Field(default="", validation_alias="INTERNAL_API_SECRET")
    chroma_dir: str = Field(default="./data/chroma_db", validation_alias="CHROMA_DIR")
    analytics_db: str = Field(default="./data/analytics.db", validation_alias="ANALYTICS_DB")
    policies_dir: str = Field(default="./policies", validation_alias="POLICIES_DIR")
    rag_similarity_threshold: float = Field(default=0.75, validation_alias="RAG_SIMILARITY_THRESHOLD")
    use_mcp_stdio: bool = Field(default=True, validation_alias="USE_MCP_STDIO")
    gemini_router_model: str = Field(default="gemini-3.5-flash-lite", validation_alias="GEMINI_ROUTER_MODEL")
    gemini_reasoning_effort: str = Field(default="minimal", validation_alias="GEMINI_REASONING_EFFORT")
    gemini_thinking_budget: int = Field(default=0, validation_alias="GEMINI_THINKING_BUDGET")
    checkpoint_guest_ttl_days: int = Field(default=7, validation_alias="CHECKPOINT_GUEST_TTL_DAYS")
    app_env: str = Field(default="development", validation_alias="APP_ENV")

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def absolute_chroma_dir(self) -> Path:
        p = Path(self.chroma_dir)
        if not p.is_absolute():
            return (BASE_DIR / p).resolve()
        return p.resolve()

    @property
    def absolute_checkpoints_db(self) -> Path:
        parent = self.absolute_chroma_dir.parent
        parent.mkdir(parents=True, exist_ok=True)
        return parent / "checkpoints.db"

    @property
    def absolute_analytics_db(self) -> Path:
        p = Path(self.analytics_db)
        if not p.is_absolute():
            res = (BASE_DIR / p).resolve()
        else:
            res = p.resolve()
        res.parent.mkdir(parents=True, exist_ok=True)
        return res

    @property
    def absolute_policies_dir(self) -> Path:
        p = Path(self.policies_dir)
        if not p.is_absolute():
            return (BASE_DIR / p).resolve()
        return p.resolve()

settings = Settings()
