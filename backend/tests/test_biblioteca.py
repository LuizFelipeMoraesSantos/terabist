import unittest
from datetime import datetime, timezone

from biblioteca.emprestimos import Emprestimo
from biblioteca.livros import Livro
from biblioteca.metrics import (
    DEVOLUCOES_REALIZADAS,
    EMPRESTIMOS_REALIZADOS,
    LIVROS_CADASTRADOS,
    USUARIOS_CADASTRADOS,
)
from biblioteca.usuarios import Usuario, _hash_password, _verify_password


class TestBibliotecaModels(unittest.TestCase):
    def test_livro_to_dict_and_str(self):
        livro = Livro(1, "Dom Casmurro", disponivel=True)
        self.assertEqual(livro.to_dict(), {"id": 1, "title": "Dom Casmurro", "available": True})
        self.assertIn("Disponível", str(livro))

    def test_usuario_password_hashing(self):
        hashed = _hash_password("senha-segura-123")
        self.assertTrue(hashed.startswith("scrypt$"))
        self.assertTrue(_verify_password("senha-segura-123", hashed))
        self.assertFalse(_verify_password("senha-errada", hashed))

    def test_emprestimo_to_dict(self):
        usuario = Usuario("u1", "Felipe", email="felipe@teste.com")
        livro = Livro(2, "Grande Sertão: Veredas", disponivel=False)
        agora = datetime(2026, 12, 18, 12, 0, tzinfo=timezone.utc)
        emprestimo = Emprestimo(10, usuario, livro, data_emprestimo=agora, ativo=True)

        data = emprestimo.to_dict()
        self.assertEqual(data["id"], 10)
        self.assertEqual(data["bookId"], 2)
        self.assertEqual(data["title"], "Grande Sertão: Veredas")
        self.assertTrue(data["active"])
        self.assertIsNone(data["returnedAt"])

    def test_prometheus_counters_registered(self):
        self.assertEqual(USUARIOS_CADASTRADOS._name, "biblioteca_usuarios_cadastrados")
        self.assertEqual(LIVROS_CADASTRADOS._name, "biblioteca_livros_cadastrados")
        self.assertEqual(EMPRESTIMOS_REALIZADOS._name, "biblioteca_emprestimos_realizados")
        self.assertEqual(DEVOLUCOES_REALIZADAS._name, "biblioteca_devolucoes_realizadas")


if __name__ == "__main__":
    unittest.main()
