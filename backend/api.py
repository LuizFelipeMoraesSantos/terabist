from contextlib import asynccontextmanager
import logging
import os

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field

from biblioteca import (
    BibliotecaError,
    GerenciadorEmprestimos,
    GerenciadorLivros,
    GerenciadorUsuarios,
    check_db,
    configurar_logging,
    init_db,
)
from biblioteca.metrics import HTTP_REQUESTS, LOGIN_TENTATIVAS, USUARIOS_CADASTRADOS

log_cadastro = logging.getLogger("cadastro_usuario")
log_login = logging.getLogger("login")

gerenciador_usuarios = GerenciadorUsuarios()
gerenciador_livros = GerenciadorLivros()
gerenciador_emprestimos = GerenciadorEmprestimos(gerenciador_usuarios, gerenciador_livros)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    configurar_logging()
    init_db()
    yield


app = FastAPI(title="Biblioteca Backend API", version="1.0.0", lifespan=lifespan)

frontend_origin = os.environ.get("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def record_http_metrics(request: Request, call_next):
    response = await call_next(request)
    if request.url.path != "/metrics":
        route = request.scope.get("route")
        route_path = getattr(route, "path", request.url.path)
        HTTP_REQUESTS.labels(
            method=request.method,
            path=route_path,
            status=str(response.status_code),
        ).inc()
    return response


class BookCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=180)


class LoanCreateRequest(BaseModel):
    userId: str = Field(..., min_length=1)
    bookId: int = Field(..., ge=1)


class LoanReturnRequest(BaseModel):
    userId: str | None = None


class UserCreateRequest(BaseModel):
    id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=8, max_length=128)
    email: str | None = None


class UserLoginRequest(BaseModel):
    id: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class UserEventRequest(BaseModel):
    userId: str = Field(..., min_length=1)


@app.exception_handler(BibliotecaError)
async def biblioteca_error_handler(_request, exc: BibliotecaError):
    return JSONResponse(status_code=exc.status_code, content={"error": str(exc)})


@app.exception_handler(ValueError)
async def value_error_handler(_request, exc: ValueError):
    return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/health")
def health():
    db_ok = check_db()
    if not db_ok:
        raise HTTPException(status_code=503, detail="PostgreSQL indisponível")
    return {"status": "ok", "database": "connected"}


@app.get("/metrics")
def metrics():
    """Expõe métricas Prometheus para o job sistema-biblioteca (porta 8000)."""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/api/events/user-registered", status_code=202)
def event_user_registered(payload: UserEventRequest):
    USUARIOS_CADASTRADOS.inc()
    log_cadastro.info("Usuário cadastrado com sucesso (id_usuario=%s)", payload.userId)
    return {"ok": True}


@app.post("/api/events/user-login", status_code=202)
def event_user_login(payload: UserEventRequest):
    LOGIN_TENTATIVAS.labels(resultado="sucesso").inc()
    log_login.info("Login realizado com sucesso (id_usuario=%s)", payload.userId)
    return {"ok": True}


@app.get("/api/library")
def get_library(user_id: str = Query(..., min_length=1)):
    books = [livro.to_dict() for livro in gerenciador_livros.listar()]
    loans = gerenciador_emprestimos.listar_por_usuario(user_id)
    return {"books": books, "loans": loans}


@app.get("/api/books")
def list_books():
    return {"books": [livro.to_dict() for livro in gerenciador_livros.listar()]}


@app.post("/api/books", status_code=201)
def create_book(payload: BookCreateRequest):
    livro = gerenciador_livros.cadastrar(payload.title)
    return {"book": livro.to_dict()}


@app.post("/api/loans", status_code=201)
def create_loan(payload: LoanCreateRequest):
    emprestimo = gerenciador_emprestimos.emprestar(payload.userId, payload.bookId)
    return {
        "loan": {
            "id": emprestimo.id_emprestimo,
            "bookId": emprestimo.livro.id_livro,
            "borrowedAt": emprestimo.data_emprestimo.isoformat(),
            "active": emprestimo.ativo,
        },
        "title": emprestimo.livro.titulo,
    }


@app.post("/api/loans/{loan_id}/return")
def return_loan(loan_id: int, payload: LoanReturnRequest | None = None):
    user_id = payload.userId if payload else None
    emprestimo = gerenciador_emprestimos.devolver(loan_id, id_usuario=user_id)
    return {
        "ok": True,
        "returnedAt": emprestimo.data_devolucao.isoformat() if emprestimo.data_devolucao else None,
    }


@app.get("/api/users")
def list_users():
    return {"users": [u.to_dict() for u in gerenciador_usuarios.listar()]}


@app.post("/api/users", status_code=201)
def create_user(payload: UserCreateRequest):
    usuario = gerenciador_usuarios.cadastrar(
        id_usuario=payload.id,
        nome=payload.name,
        senha=payload.password,
        email=payload.email,
    )
    return {"user": usuario.to_dict()}


@app.post("/api/users/login")
def login_user(payload: UserLoginRequest):
    usuario = gerenciador_usuarios.login(payload.id, payload.password)
    return {"user": usuario.to_dict()}
