from prometheus_client import Counter

# MONITORAMENTO: contabilizar usuários cadastrados
USUARIOS_CADASTRADOS = Counter(
    "biblioteca_usuarios_cadastrados_total",
    "Total de usuários cadastrados na biblioteca",
)

# MONITORAMENTO: contabilizar livros cadastrados
LIVROS_CADASTRADOS = Counter(
    "biblioteca_livros_cadastrados_total",
    "Total de livros cadastrados no catálogo",
)

# MONITORAMENTO: contabilizar empréstimos realizados
EMPRESTIMOS_REALIZADOS = Counter(
    "biblioteca_emprestimos_realizados_total",
    "Total de empréstimos realizados",
)

# MONITORAMENTO: contabilizar devoluções realizadas
DEVOLUCOES_REALIZADAS = Counter(
    "biblioteca_devolucoes_realizadas_total",
    "Total de devoluções realizadas",
)

LOGIN_TENTATIVAS = Counter(
    "biblioteca_login_tentativas_total",
    "Total de tentativas de login",
    ["resultado"],
)

HTTP_REQUESTS = Counter(
    "biblioteca_http_requests_total",
    "Total de requisições HTTP processadas pelo backend",
    ["method", "path", "status"],
)
