import logging
from datetime import datetime, timezone

from psycopg import errors

from .db import ConflictError, NotFoundError, get_connection
from .livros import Livro
from .metrics import DEVOLUCOES_REALIZADAS, EMPRESTIMOS_REALIZADOS
from .usuarios import Usuario

log_emprestimo = logging.getLogger("emprestimo")
log_devolucao = logging.getLogger("devolucao")


class Emprestimo:

    def __init__(self, id_emprestimo, usuario, livro, data_emprestimo=None, data_devolucao=None, ativo=True):
        self.id_emprestimo = id_emprestimo
        self.usuario = usuario
        self.livro = livro
        self.data_emprestimo = data_emprestimo or datetime.now(timezone.utc)
        self.data_devolucao = data_devolucao
        self.ativo = ativo

    def to_dict(self):
        return {
            "id": self.id_emprestimo,
            "bookId": self.livro.id_livro,
            "title": self.livro.titulo,
            "borrowedAt": self.data_emprestimo.isoformat() if self.data_emprestimo else None,
            "returnedAt": self.data_devolucao.isoformat() if self.data_devolucao else None,
            "active": self.ativo,
        }

    def __str__(self):
        status = "Ativo" if self.ativo else "Devolvido"
        return f"[{self.id_emprestimo}]{self.livro.titulo} -> {self.usuario.nome}({status})"


class GerenciadorEmprestimos:

    def __init__(self, gerenciador_usuarios, gerenciador_livros):
        self.emprestimos = {}
        self.proximo_id = 1
        self.gerenciador_usuarios = gerenciador_usuarios
        self.gerenciador_livros = gerenciador_livros

    # MONITORAMENTO: contabilizar empréstimos realizados
    def emprestar(self, id_usuario, id_livro):
        usuario = self.gerenciador_usuarios.buscar(id_usuario)
        if usuario is None:
            log_emprestimo.warning("Usuário não encontrado (id_usuario=%s)", id_usuario)
            raise NotFoundError("Usuário não encontrado.")

        try:
            with get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT id, title, available FROM library_books WHERE id = %s FOR UPDATE",
                        (id_livro,),
                    )
                    book_row = cur.fetchone()
                    if book_row is None:
                        log_emprestimo.warning("Livro não encontrado (id_livro=%s)", id_livro)
                        raise NotFoundError("Livro não encontrado.")

                    if not book_row["available"]:
                        log_emprestimo.warning(
                            "Livro não está disponível para empréstimo (id_livro=%s)", id_livro
                        )
                        raise ConflictError("Este livro já está emprestado.")

                    cur.execute(
                        "UPDATE library_books SET available = FALSE WHERE id = %s AND available = TRUE",
                        (id_livro,),
                    )
                    cur.execute(
                        """
                        INSERT INTO library_loans (user_id, book_id, active)
                        VALUES (%s, %s, TRUE)
                        RETURNING id, user_id, book_id, borrowed_at, returned_at, active
                        """,
                        (usuario.id_usuario, id_livro),
                    )
                    loan_row = cur.fetchone()
        except errors.UniqueViolation as exc:
            log_emprestimo.warning("Livro já possui empréstimo ativo (id_livro=%s)", id_livro)
            raise ConflictError("Este livro já está emprestado.") from exc

        livro = Livro(book_row["id"], book_row["title"], disponivel=False)
        emprestimo = Emprestimo(
            id_emprestimo=loan_row["id"],
            usuario=usuario,
            livro=livro,
            data_emprestimo=loan_row["borrowed_at"],
            data_devolucao=loan_row["returned_at"],
            ativo=loan_row["active"],
        )
        self.emprestimos[emprestimo.id_emprestimo] = emprestimo
        EMPRESTIMOS_REALIZADOS.inc()
        log_emprestimo.info(
            "Empréstimo realizado (id_emprestimo=%s, id_usuario=%s, id_livro=%s)",
            emprestimo.id_emprestimo,
            usuario.id_usuario,
            id_livro,
        )
        return emprestimo

    # MONITORAMENTO: contabilizar devoluções realizadas
    def devolver(self, id_emprestimo, id_usuario=None):
        with get_connection() as conn:
            with conn.cursor() as cur:
                if id_usuario is not None:
                    cur.execute(
                        """
                        SELECT l.id, l.user_id, l.book_id, l.borrowed_at, l.returned_at, l.active,
                               b.title
                        FROM library_loans l
                        JOIN library_books b ON b.id = l.book_id
                        WHERE l.id = %s AND l.user_id = %s
                        FOR UPDATE OF l
                        """,
                        (id_emprestimo, str(id_usuario)),
                    )
                else:
                    cur.execute(
                        """
                        SELECT l.id, l.user_id, l.book_id, l.borrowed_at, l.returned_at, l.active,
                               b.title
                        FROM library_loans l
                        JOIN library_books b ON b.id = l.book_id
                        WHERE l.id = %s
                        FOR UPDATE OF l
                        """,
                        (id_emprestimo,),
                    )
                row = cur.fetchone()

                if row is None:
                    log_devolucao.warning("Empréstimo não encontrado (id_emprestimo=%s)", id_emprestimo)
                    raise NotFoundError("Empréstimo não encontrado.")

                if not row["active"]:
                    log_devolucao.warning(
                        "Este empréstimo já foi devolvido (id_emprestimo=%s)", id_emprestimo
                    )
                    raise ConflictError("Este empréstimo já foi devolvido.")

                returned_at = datetime.now(timezone.utc)
                cur.execute(
                    """
                    UPDATE library_loans
                    SET active = FALSE, returned_at = %s
                    WHERE id = %s AND active = TRUE
                    """,
                    (returned_at, id_emprestimo),
                )
                cur.execute(
                    "UPDATE library_books SET available = TRUE WHERE id = %s",
                    (row["book_id"],),
                )

        usuario = self.gerenciador_usuarios.buscar(row["user_id"]) or Usuario(row["user_id"], "")
        livro = Livro(row["book_id"], row["title"], disponivel=True)
        emprestimo = Emprestimo(
            id_emprestimo=row["id"],
            usuario=usuario,
            livro=livro,
            data_emprestimo=row["borrowed_at"],
            data_devolucao=returned_at,
            ativo=False,
        )
        DEVOLUCOES_REALIZADAS.inc()
        log_devolucao.info("Livro devolvido (id_emprestimo=%s)", id_emprestimo)
        return emprestimo

    def listar_por_usuario(self, id_usuario):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT l.id, l.book_id, b.title, l.borrowed_at, l.returned_at, l.active
                    FROM library_loans l
                    INNER JOIN library_books b ON b.id = l.book_id
                    WHERE l.user_id = %s
                    ORDER BY l.borrowed_at DESC
                    """,
                    (str(id_usuario),),
                )
                rows = cur.fetchall()

        return [
            {
                "id": r["id"],
                "bookId": r["book_id"],
                "title": r["title"],
                "borrowedAt": r["borrowed_at"].isoformat() if r["borrowed_at"] else None,
                "returnedAt": r["returned_at"].isoformat() if r["returned_at"] else None,
                "active": r["active"],
            }
            for r in rows
        ]

    def listar_ativos(self):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT l.id, l.user_id, l.book_id, l.borrowed_at, l.returned_at, l.active,
                           b.title, b.available, u.name AS user_name, u.email AS user_email
                    FROM library_loans l
                    JOIN library_books b ON b.id = l.book_id
                    LEFT JOIN "user" u ON u.id = l.user_id
                    WHERE l.active = TRUE
                    ORDER BY l.borrowed_at DESC
                    """
                )
                rows = cur.fetchall()

        return [
            Emprestimo(
                id_emprestimo=r["id"],
                usuario=Usuario(r["user_id"], r["user_name"] or "", email=r["user_email"]),
                livro=Livro(r["book_id"], r["title"], disponivel=r["available"]),
                data_emprestimo=r["borrowed_at"],
                data_devolucao=r["returned_at"],
                ativo=r["active"],
            )
            for r in rows
        ]

    def buscar(self, id_emprestimo):
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT l.id, l.user_id, l.book_id, l.borrowed_at, l.returned_at, l.active,
                           b.title, b.available, u.name AS user_name, u.email AS user_email
                    FROM library_loans l
                    JOIN library_books b ON b.id = l.book_id
                    LEFT JOIN "user" u ON u.id = l.user_id
                    WHERE l.id = %s
                    """,
                    (id_emprestimo,),
                )
                r = cur.fetchone()

        if r is None:
            return None

        return Emprestimo(
            id_emprestimo=r["id"],
            usuario=Usuario(r["user_id"], r["user_name"] or "", email=r["user_email"]),
            livro=Livro(r["book_id"], r["title"], disponivel=r["available"]),
            data_emprestimo=r["borrowed_at"],
            data_devolucao=r["returned_at"],
            ativo=r["active"],
        )