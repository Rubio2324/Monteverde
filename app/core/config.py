from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    max_intentos_login: int = 5
    bloqueo_minutos: int = 15

    # Importacion de inscripciones
    fuente_inscripciones: str = "archivo"  # "archivo" o "google"
    archivo_inscripciones: str = "datos_prueba/inscripciones_prueba.json"
    programa_inscripcion: str = "Juventus"
    google_sheet_id: str | None = None
    google_hoja_rango: str = "Respuestas de formulario 1"
    google_credenciales: str = "credentials/google-service-account.json"
    # Cada cuantos segundos se revisa la hoja; 0 desactiva la importacion automatica
    # 0 = solo se importa con el boton "Importar respuestas" (decision de Monte Verde)
    importacion_automatica_segundos: int = 0

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()
