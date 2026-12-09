"""Ambiente isolado para os testes de API: uma cópia temporária do código, com um banco vazio.

O df_resolve/app.py se liga ao instance/denuncias.db que fica ao lado dele, já na importação. Por isso os
testes nunca importam o app do projeto: importam o de uma cópia, sem bancos e sem fotos. O banco e a pasta
de fotos de teste nascem dentro da cópia.

A pasta temporária é apagada sempre, inclusive quando o teste ou a preparação falha (addCleanup).
"""
import importlib
import importlib.util
import os
import secrets
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

CODIGO = Path(__file__).resolve().parent.parent / 'df_resolve'
IGNORADOS = shutil.ignore_patterns('instance', '__pycache__', '*.pyc', '*.db', '*.sqlite', '*.sqlite3')


def _modulos_do_pacote():
    return {nome: m for nome, m in sys.modules.items() if nome == 'df_resolve' or nome.startswith('df_resolve.')}


def _exigir_dentro(raiz, caminho):
    if raiz not in Path(caminho).resolve().parents:
        raise RuntimeError(f'Caminho fora da pasta temporária, teste interrompido: {caminho}')


class ApiTestCase(unittest.TestCase):
    """Cada teste recebe a própria cópia do código, com banco vazio, em self.raiz."""

    def setUp(self):
        # As limpezas rodam na ordem inversa: fecha o banco, devolve os módulos e só então apaga a pasta.
        temporaria = tempfile.TemporaryDirectory(prefix='df-resolve-testes-')
        self.addCleanup(temporaria.cleanup)
        self.raiz = Path(temporaria.name).resolve()
        shutil.copytree(CODIGO, self.raiz / 'df_resolve', ignore=IGNORADOS)

        self._usar_a_copia()
        modulo = importlib.import_module('df_resolve.app')
        self.app, self.db = modulo.app, modulo.db
        self.addCleanup(self._fechar_banco)
        self.pasta_fotos = Path(self.app.config['PASTA_FOTOS'])

        # Trava: nada é gravado se algum caminho não estiver dentro da pasta temporária.
        for m in _modulos_do_pacote().values():
            if getattr(m, '__file__', None):
                _exigir_dentro(self.raiz, m.__file__)
        with self.app.app_context():
            _exigir_dentro(self.raiz, self.db.engine.url.database)
        _exigir_dentro(self.raiz, self.pasta_fotos)

        self.modelos = importlib.import_module('df_resolve.models.models')
        self.auth_tokens = importlib.import_module('df_resolve.auth_tokens')
        with self.app.app_context():
            self.db.create_all()
        self.cliente = self.app.test_client()

    def _usar_a_copia(self):
        """Troca, até o fim do teste, o pacote df_resolve do projeto pelo da cópia."""
        originais, caminho = _modulos_do_pacote(), sys.path[:]

        def devolver():
            for nome in _modulos_do_pacote():
                del sys.modules[nome]
            sys.modules.update(originais)
            sys.path[:] = caminho

        self.addCleanup(devolver)
        for nome in originais:
            del sys.modules[nome]
        sys.path.insert(0, str(self.raiz))
        importlib.invalidate_caches()
        _exigir_dentro(self.raiz, importlib.util.find_spec('df_resolve').origin)

        # Configuração própria do teste, sem depender das variáveis da máquina.
        variaveis = {n: v for n, v in os.environ.items() if not n.startswith('DF_RESOLVE_')}
        variaveis['DF_RESOLVE_SECRET_KEY'] = secrets.token_hex(32)
        ambiente = mock.patch.dict(os.environ, variaveis, clear=True)
        ambiente.start()
        self.addCleanup(ambiente.stop)

    def _fechar_banco(self):
        # No Windows, um banco aberto impede apagar a pasta.
        with self.app.app_context():
            self.db.session.remove()
            self.db.engine.dispose()

    # ---------- Apoio aos testes ----------
    def criar_conta(self, username, admin=False):
        """Cria a conta direto no banco de teste, sem senha utilizável, e devolve o cabeçalho com o token."""
        with self.app.app_context():
            conta = self.modelos.User(username=username, password='!', is_admin=admin)
            self.db.session.add(conta)
            self.db.session.commit()
            return {'Authorization': 'Bearer ' + self.auth_tokens.emitir_token(conta)[0]}

    def denuncias(self):
        """Todas as linhas e colunas da tabela denuncia."""
        tabela = self.modelos.Denuncia.__table__
        with self.app.app_context():
            return [tuple(linha) for linha in self.db.session.execute(self.db.select(tabela).order_by(tabela.c.id))]

    def arquivos(self):
        """Nome e conteúdo de cada arquivo da pasta de fotos de teste."""
        if not self.pasta_fotos.exists():
            return {}
        return {p.name: p.read_bytes() for p in self.pasta_fotos.iterdir()}
