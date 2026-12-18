import logging

from psycopg import errors

from .db import BibliotecaError, ConflictError, get_connection
from .metrics import LIVROS_CADASTRADOS

log = logging.getLogger("cadastro_livro")


class Livro:

    def __init__(self, id_livro, titulo, disponivel=True):
        self.id_livro = id_livro
        self.titulo = titulo
        self.disponivel = disponivel

    def to_dict(self):
        return {
            "id": self.id_livro,
            "title": self.titulo,
            "available": self.disponivel,
        }

    def __str__(self):
        status = "Disponível" if self.disponivel else "Emprestado"
        return f"[{self.id_livro}] {self.titulo} - {status}"


class GerenciadorLivros:

    def __init__(self):
        self.livros = {}

    # MONITORAMENTO: contabilizar livros cadastrados
    def cadastrar(self, titulo, id_livro=None):
        titulo_limpo = str(titulo).strip()
        if not titulo_limpo or len(titulo_limpo) > 180:
            raise BibliotecaError("O título deve ter entre 1 e 180 caracteres.", status_code=400)

        try:
            with get_connection() as conn:
                with conn.cursor() as cur:
                    if id_livro is not None:
                        cur.execute(
                            """
                            INSERT INTO library_books (id, title, available)
                            VALUES (%s, %s, TRUE)
                            RETURNING id, title, available
                            """,
                            (id_livro, titulo_limpo),
                        )
                        row = cur.fetchone()
                        cur.execute(
                            """
                            SELECT setval(
                                pg_get_serial_sequence('library_books', 'id'),
                                GREATEST((SELECT COALESCE(MAX(id), 1) FROM library_books), 1)
                            )
                            """
                        )
                    else:
                        cur.execute(
                            """
                            INSERT INTO library_books (title, available)
                            VALUES (%s, TRUE)
                            RETURNING id, title, available
                            """,
                            (titulo_limpo,),
                        )
                        row = cur.fetchone()
        except errors.UniqueViolation as exc:
            log.warning("Livro já cadastrado (id_livro=%s, titulo=%s)", id_livro, titulo_limpo)
            raise ConflictError("Esse título já está no catálogo.") from exc

        livro = Livro(row["id"], row["title"], row["available"])
        self.livros[livro.id_livro] = livro
        LIVROS_CADASTRADOS.inc()
        log.info("Livro cadastrado com sucesso (id_livro=%s)", livro.id_livro)
        return livro

    def buscar(self, id_livro):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, title, available FROM library_books WHERE id = %s",
                    (id_livro,),
                )
                row = cur.fetchone()

        if row is None:
            return None
        return Livro(row["id"], row["title"], row["available"])

    def listar(self):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, title, available FROM library_books ORDER BY title ASC"
                )
                rows = cur.fetchall()
        return [Livro(r["id"], r["title"], r["available"]) for r in rows]
