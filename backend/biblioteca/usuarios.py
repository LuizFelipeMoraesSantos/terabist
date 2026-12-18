import hashlib
import hmac
import logging
import secrets
import uuid

from psycopg import errors

from .db import ConflictError, NotFoundError, get_connection
from .metrics import LOGIN_TENTATIVAS, USUARIOS_CADASTRADOS

log_cadastro = logging.getLogger("cadastro_usuario")
log_login = logging.getLogger("login")


def _hash_password(senha: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(senha.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"scrypt${salt}${digest.hex()}"


def _verify_password(senha: str, stored: str | None) -> bool:
    if not stored:
        return False
    if stored.startswith("scrypt$"):
        parts = stored.split("$")
        if len(parts) != 3:
            return False
        _, salt, expected_hex = parts
        digest = hashlib.scrypt(senha.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
        return hmac.compare_digest(digest.hex(), expected_hex)
    return hmac.compare_digest(stored, senha)


class Usuario:

    def __init__(self, id_usuario, nome, senha="", email=None):
        self.id_usuario = id_usuario
        self.nome = nome
        self.senha = senha
        self.email = email or f"{id_usuario}@biblioteca.local"

    def to_dict(self):
        return {
            "id": self.id_usuario,
            "name": self.nome,
            "email": self.email,
        }

    def __str__(self):
        return f"[{self.id_usuario}] {self.nome}"


class GerenciadorUsuarios:

    def __init__(self):
        self.usuarios = {}

    # MONITORAMENTO: contabilizar usuários cadastrados
    def cadastrar(self, id_usuario, nome, senha, email=None):
        user_id = str(id_usuario).strip()
        user_email = (email or f"{user_id}@biblioteca.local").strip().lower()
        password_hash = _hash_password(senha)

        try:
            with get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO "user" (id, name, email, "emailVerified")
                        VALUES (%s, %s, %s, FALSE)
                        RETURNING id, name, email
                        """,
                        (user_id, nome.strip(), user_email),
                    )
                    row = cur.fetchone()
                    cur.execute(
                        """
                        INSERT INTO "account" (id, "accountId", "providerId", "userId", password)
                        VALUES (%s, %s, 'credential', %s, %s)
                        """,
                        (str(uuid.uuid4()), user_id, user_id, password_hash),
                    )
        except errors.UniqueViolation as exc:
            log_cadastro.warning("Cadastro duplicado: usuário já cadastrado com esse ID (id_usuario=%s)", user_id)
            raise ConflictError("Usuário já cadastrado com esse ID ou e-mail.") from exc

        usuario = Usuario(row["id"], row["name"], password_hash, email=row["email"])
        self.usuarios[usuario.id_usuario] = usuario
        USUARIOS_CADASTRADOS.inc()
        log_cadastro.info("Usuário cadastrado com sucesso (id_usuario=%s)", usuario.id_usuario)
        return usuario

    def buscar(self, id_usuario):
        user_key = str(id_usuario).strip()
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT u.id, u.name, u.email, a.password
                    FROM "user" u
                    LEFT JOIN "account" a
                        ON a."userId" = u.id AND a."providerId" = 'credential'
                    WHERE u.id = %s OR u.email = %s
                    LIMIT 1
                    """,
                    (user_key, user_key.lower()),
                )
                row = cur.fetchone()

        if row is None:
            return None

        return Usuario(row["id"], row["name"], row["password"] or "", email=row["email"])

    def listar(self):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('SELECT id, name, email FROM "user" ORDER BY name ASC')
                rows = cur.fetchall()
        return [Usuario(r["id"], r["name"], email=r["email"]) for r in rows]

    def login(self, id_usuario, senha):
        usuario = self.buscar(id_usuario)

        if usuario is None:
            LOGIN_TENTATIVAS.labels(resultado="falha").inc()
            log_login.warning("Tentativa de login inválida: usuário não encontrado (id_usuario=%s)", id_usuario)
            raise NotFoundError("Usuário não encontrado")

        if not _verify_password(senha, usuario.senha):
            LOGIN_TENTATIVAS.labels(resultado="falha").inc()
            log_login.warning("Tentativa de login inválida: senha incorreta (id_usuario=%s)", id_usuario)
            raise ValueError("Senha incorreta")

        LOGIN_TENTATIVAS.labels(resultado="sucesso").inc()
        log_login.info("Login realizado com sucesso (id_usuario=%s)", usuario.id_usuario)
        return usuario
