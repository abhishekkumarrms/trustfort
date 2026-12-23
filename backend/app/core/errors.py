"""Every error leaves the API in one shape: {"error": {"code", "message", "fields"}}."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, fields: dict[str, str] | None = None, headers=None):
        super().__init__(message)
        self.status, self.code, self.message, self.fields = status, code, message, fields or {}
        self.headers = headers


def not_found(what: str = "This item") -> ApiError:
    return ApiError(404, "not_found", f"{what} was not found.")


def forbidden() -> ApiError:
    return ApiError(403, "forbidden", "You do not have access to this.")


def invalid(fields: dict[str, str], message: str = "Check the highlighted fields.") -> ApiError:
    return ApiError(422, "invalid", message, fields)


def conflict(message: str, fields: dict[str, str] | None = None) -> ApiError:
    return ApiError(409, "conflict", message, fields)


def _body(code: str, message: str, fields=None) -> dict:
    return {"error": {"code": code, "message": message, "fields": fields or {}}}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError):
        return JSONResponse(_body(exc.code, exc.message, exc.fields), exc.status, headers=exc.headers)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException):
        return JSONResponse(_body("http_error", str(exc.detail)), exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError):
        fields = {}
        for error in exc.errors():
            path = ".".join(str(p) for p in error["loc"][1:]) or "body"
            fields[path] = error["msg"].removeprefix("Value error, ")
        return JSONResponse(_body("invalid", "Check the highlighted fields.", fields), 422)
