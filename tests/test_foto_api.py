"""Testes das rotas /denuncias/<id>/foto, com test_client, sobre uma cópia temporária (ver ambiente.py).

Nunca usam o banco nem as fotos do projeto. Contas, denúncias e fotos são criadas em cada teste.
"""
import io
import unittest

from tests.ambiente import ApiTestCase
from tests.dados_fotos import JPEG_COMPLETO, JPEG_CORTADO, JPEG_LIMPO, PNG_COMPLETO, PNG_LIMPO

ID_INEXISTENTE = 999999
MB = 1024 * 1024
CAMPOS_JSON = {'id', 'titulo', 'descricao', 'endereco', 'status', 'categoria', 'latitude', 'longitude', 'foto_url'}


class FotoTestCase(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.dona = self.criar_conta('dona_teste')

    def criar_denuncia(self):
        r = self.cliente.post('/denuncias/', headers=self.dona, json={
            'titulo': 'Teste', 'descricao': 'Teste', 'endereco': 'Teste', 'categoria': 'buraco'})
        self.assertEqual(r.status_code, 201)
        return r.get_json()['denuncia']['id']

    def pedir(self, metodo, numero, auth, conteudo=JPEG_COMPLETO, nome='f.jpg'):
        """PUT, GET ou DELETE da foto. Todo PUT usa o mesmo JPEG aceito, a menos que o teste peça outro."""
        extra = {}
        if metodo == 'PUT':
            extra = {'data': {'foto': (io.BytesIO(conteudo), nome)}, 'content_type': 'multipart/form-data'}
        r = self.cliente.open(f'/denuncias/{numero}/foto', method=metodo, headers=auth, **extra)
        r.get_data()  # lê tudo antes de fechar o arquivo
        r.close()
        r.request.environ['wsgi.input'].close()  # em envios grandes, o test_client usa um arquivo temporário
        return r

    def criar_com_foto(self):
        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        return numero

    def mudar_status(self, numero, status):
        with self.app.app_context():
            self.db.session.get(self.modelos.Denuncia, numero).status = status
            self.db.session.commit()

    def nome_da_foto(self, numero):
        with self.app.app_context():
            return self.db.session.get(self.modelos.Denuncia, numero).foto


class TestFoto(FotoTestCase):
    def test_i1_jpeg_gravado_e_servido_sem_metadados(self):
        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        self.assertEqual(list(self.arquivos().values()), [JPEG_LIMPO])
        r = self.pedir('GET', numero, self.dona)
        self.assertEqual((r.status_code, r.mimetype, r.data), (200, 'image/jpeg', JPEG_LIMPO))

    def test_i2_arquivo_ilegivel_recusado_e_foto_anterior_mantida(self):
        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        linhas, arquivos = self.denuncias(), self.arquivos()
        r = self.pedir('PUT', numero, self.dona, JPEG_CORTADO)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.get_json(), {'message': 'Não foi possível ler a foto. Envie outra foto JPEG ou PNG.'})
        self.assertEqual(self.denuncias(), linhas)
        self.assertEqual(self.arquivos(), arquivos)

    def test_i3_png_troca_a_foto_e_apaga_a_antiga(self):
        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        self.assertEqual(self.pedir('PUT', numero, self.dona, PNG_COMPLETO).status_code, 200)
        arquivos = self.arquivos()
        self.assertEqual(list(arquivos.values()), [PNG_LIMPO])
        self.assertTrue(next(iter(arquivos)).endswith('.png'))

    def test_i4_foto_servida_sem_cache(self):
        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        r = self.pedir('GET', numero, self.dona)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers.get('Cache-Control'), 'no-store')
        self.assertEqual(r.headers.get('X-Content-Type-Options'), 'nosniff')

    def test_i5_admin_ve_mas_nao_troca_nem_remove_foto_de_outra_conta(self):
        admin = self.criar_conta('admin_teste', admin=True)
        pendente, resolvida = self.criar_denuncia(), self.criar_denuncia()
        for numero in (pendente, resolvida):
            self.assertEqual(self.pedir('PUT', numero, self.dona).status_code, 200)
        with self.app.app_context():
            self.db.session.get(self.modelos.Denuncia, resolvida).status = 'Resolvida'
            self.db.session.commit()
        linhas, arquivos = self.denuncias(), self.arquivos()
        self.assertEqual(len(arquivos), 2)

        # O token vale e é de admin: ele vê as duas fotos.
        for numero in (pendente, resolvida):
            self.assertEqual(self.pedir('GET', numero, admin).status_code, 200)

        # 404 igual ao de um id inexistente, também na Resolvida (a checagem de dono vem antes da de status).
        for metodo in ('PUT', 'DELETE'):
            ausente = self.pedir(metodo, ID_INEXISTENTE, admin)
            self.assertEqual(ausente.status_code, 404)
            for nome, numero in {'Pendente': pendente, 'Resolvida': resolvida}.items():
                with self.subTest(metodo=metodo, status=nome):
                    r = self.pedir(metodo, numero, admin)
                    self.assertEqual(r.status_code, 404)
                    self.assertEqual(r.get_json(), ausente.get_json())
                    self.assertEqual(self.denuncias(), linhas)
                    self.assertEqual(self.arquivos(), arquivos)

        # Controle: os mesmos pedidos, com o mesmo JPEG, funcionam para a dona.
        self.assertEqual(self.pedir('PUT', pendente, self.dona).status_code, 200)
        self.assertNotEqual(self.denuncias(), linhas)
        self.assertEqual(self.pedir('DELETE', pendente, self.dona).status_code, 200)
        self.assertEqual(len(self.arquivos()), 1)

    def test_i6_outro_formato_recusado_mesmo_com_nome_de_jpeg(self):
        numero = self.criar_com_foto()
        linhas, arquivos = self.denuncias(), self.arquivos()
        casos = {'GIF': b'GIF89a' + bytes(50), 'WebP': b'RIFF\x32\x00\x00\x00WEBPVP8 ' + bytes(50),
                 'texto': b'isto nao e uma foto', 'HTML': b'<!DOCTYPE html><script>alert(1)</script>'}
        for nome, conteudo in casos.items():
            with self.subTest(nome):
                r = self.pedir('PUT', numero, self.dona, conteudo)
                self.assertEqual(r.status_code, 400)
                self.assertEqual(r.get_json(), {'message': 'Formato não aceito. Envie uma foto JPEG ou PNG.'})
                self.assertEqual(self.denuncias(), linhas)
                self.assertEqual(self.arquivos(), arquivos)

    def test_i7_limites_de_tamanho_respondem_em_json(self):
        """Foto acima de 5 MB: 400. Corpo acima de 6 MB: 413. Nos dois casos, a foto anterior continua."""
        def jpeg(total):
            # Os bytes depois do fim da imagem saem na limpeza: o arquivo é válido, e só o tamanho muda.
            return JPEG_LIMPO + bytes(total - len(JPEG_LIMPO))

        numero = self.criar_denuncia()
        self.assertEqual(self.pedir('PUT', numero, self.dona, jpeg(5 * MB)).status_code, 200)
        linhas, arquivos = self.denuncias(), self.arquivos()
        self.assertEqual(list(arquivos.values()), [JPEG_LIMPO])
        for total, status, mensagem in (
                (5 * MB + 1, 400, 'A foto deve ter no máximo 5 MB.'),
                (6 * MB + 1, 413, 'Arquivo grande demais. Envie uma foto de até 5 MB.')):
            with self.subTest(bytes=total):
                r = self.pedir('PUT', numero, self.dona, jpeg(total))
                self.assertEqual((r.status_code, r.mimetype), (status, 'application/json'))
                self.assertEqual(r.get_json(), {'message': mensagem})
                self.assertEqual(self.denuncias(), linhas)
                self.assertEqual(self.arquivos(), arquivos)

    def test_i8_nome_do_arquivo_gerado_pelo_servidor(self):
        numero = self.criar_denuncia()
        nomes = []
        for _ in range(2):
            self.assertEqual(self.pedir('PUT', numero, self.dona, nome='../../fora.jpg').status_code, 200)
            self.assertEqual(list(self.arquivos()), [self.nome_da_foto(numero)])
            nomes.append(self.nome_da_foto(numero))
            self.assertRegex(nomes[-1], r'\A[0-9a-f]{32}\.jpg\Z')
        self.assertNotEqual(nomes[0], nomes[1], 'o mesmo conteúdo deve ganhar um nome novo a cada envio')
        self.assertEqual(list(self.raiz.rglob('*fora*')), [])

    def test_i9_foto_so_para_a_dona_ou_admin(self):
        outra, admin = self.criar_conta('outra_teste'), self.criar_conta('admin_teste', admin=True)
        numero = self.criar_com_foto()

        ausente = self.pedir('GET', ID_INEXISTENTE, outra)
        r = self.pedir('GET', numero, outra)
        self.assertEqual((ausente.status_code, r.status_code), (404, 404))
        self.assertEqual(r.get_json(), ausente.get_json())
        for nome, auth in {'sem login': None, 'token inválido': {'Authorization': 'Bearer ' + 'x' * 43}}.items():
            with self.subTest(nome):
                r = self.pedir('GET', numero, auth)
                self.assertEqual((r.status_code, r.get_json()), (401, {'message': 'Autenticação necessária.'}))

        # Controle: a foto existe, e a dona e o admin a recebem.
        for nome, auth in {'dona': self.dona, 'admin': admin}.items():
            with self.subTest(nome):
                r = self.pedir('GET', numero, auth)
                self.assertEqual((r.status_code, r.data), (200, JPEG_LIMPO))

    def test_i10_envio_troca_e_remocao_so_com_status_pendente(self):
        com_foto, sem_foto = self.criar_com_foto(), self.criar_denuncia()
        pedidos = {'envio': ('PUT', sem_foto), 'troca': ('PUT', com_foto), 'remoção': ('DELETE', com_foto)}
        for status in ('Em análise', 'Resolvida', 'Rejeitada'):
            self.mudar_status(com_foto, status)
            self.mudar_status(sem_foto, status)
            linhas, arquivos = self.denuncias(), self.arquivos()
            for nome, (metodo, numero) in pedidos.items():
                with self.subTest(status=status, pedido=nome):
                    r = self.pedir(metodo, numero, self.dona)
                    self.assertEqual(r.status_code, 409)
                    self.assertEqual(r.get_json(),
                                     {'message': 'Só é possível alterar denúncias com status Pendente.'})
                    self.assertEqual(self.denuncias(), linhas)
                    self.assertEqual(self.arquivos(), arquivos)

        # Controle: de volta a Pendente, os mesmos pedidos funcionam.
        self.mudar_status(com_foto, 'Pendente')
        self.mudar_status(sem_foto, 'Pendente')
        for nome, (metodo, numero) in pedidos.items():
            with self.subTest(status='Pendente', pedido=nome):
                self.assertEqual(self.pedir(metodo, numero, self.dona).status_code, 200)

    def test_i11_excluir_a_denuncia_apaga_so_a_foto_dela(self):
        excluida, outra = self.criar_com_foto(), self.criar_com_foto()
        arquivos = self.arquivos()
        self.assertEqual(set(arquivos), {self.nome_da_foto(excluida), self.nome_da_foto(outra)})
        self.assertEqual(len(arquivos), 2)

        # Fora de Pendente a exclusão é recusada, e a foto fica.
        self.mudar_status(excluida, 'Em análise')
        linhas = self.denuncias()
        self.assertEqual(self.cliente.delete(f'/denuncias/{excluida}', headers=self.dona).status_code, 409)
        self.assertEqual(self.denuncias(), linhas)
        self.assertEqual(self.arquivos(), arquivos)

        self.mudar_status(excluida, 'Pendente')
        self.assertEqual(self.cliente.delete(f'/denuncias/{excluida}', headers=self.dona).status_code, 200)
        self.assertEqual(set(self.arquivos()), {self.nome_da_foto(outra)})
        self.assertEqual(self.pedir('GET', excluida, self.dona).status_code, 404)
        self.assertEqual(self.pedir('GET', outra, self.dona).status_code, 200)

    def test_i12_json_sem_caminho_do_disco(self):
        admin = self.criar_conta('admin_teste', admin=True)
        numero = self.criar_com_foto()
        arquivo = self.nome_da_foto(numero)
        url, da_dona, do_admin = f'/denuncias/{numero}', CAMPOS_JSON, CAMPOS_JSON | {'autor'}

        def json(metodo, caminho, auth, corpo=None):
            r = self.cliente.open(caminho, method=metodo, headers=auth, json=corpo)
            self.assertEqual(r.status_code, 200)
            return r.get_json()

        respostas = {
            'lista': (da_dona, json('GET', '/denuncias/', self.dona)[0]),
            'detalhe': (da_dona, json('GET', url, self.dona)),
            'edição': (da_dona, json('PATCH', url, self.dona, {'titulo': 'Outro'})),
            'lista do admin': (do_admin, json('GET', '/admin/denuncias', admin)[0]),
            'detalhe do admin': (do_admin, json('GET', f'/admin{url}', admin)),
            'status pelo admin': (do_admin, json('PATCH', f'/admin{url}/status', admin, {'status': 'Pendente'})),
        }
        for nome, (campos, dados) in respostas.items():
            with self.subTest(nome):
                self.confere_json(dados, campos, f'{url}/foto?v={arquivo[:8]}', arquivo)

        # O envio e a remoção da foto também devolvem a denúncia.
        dados = self.pedir('PUT', numero, self.dona).get_json()
        arquivo = self.nome_da_foto(numero)
        with self.subTest('envio da foto'):
            self.confere_json(dados, da_dona, f'{url}/foto?v={arquivo[:8]}', arquivo)
        with self.subTest('remoção da foto'):
            self.confere_json(self.pedir('DELETE', numero, self.dona).get_json(), da_dona, None, arquivo)

    def test_i13_outra_conta_ou_sem_login_nao_troca_nem_remove_a_foto(self):
        outra = self.criar_conta('outra_teste')
        numero = self.criar_com_foto()
        linhas, arquivos = self.denuncias(), self.arquivos()
        for metodo in ('PUT', 'DELETE'):
            ausente = self.pedir(metodo, ID_INEXISTENTE, outra)
            self.assertEqual(ausente.status_code, 404)
            for nome, auth, status, corpo in (
                    ('outra conta', outra, 404, ausente.get_json()),
                    ('sem login', None, 401, {'message': 'Autenticação necessária.'})):
                with self.subTest(metodo=metodo, quem=nome):
                    r = self.pedir(metodo, numero, auth)
                    self.assertEqual((r.status_code, r.get_json()), (status, corpo))
                    self.assertEqual(self.denuncias(), linhas)
                    self.assertEqual(self.arquivos(), arquivos)

        # Controle: os mesmos pedidos funcionam para a dona.
        for metodo in ('PUT', 'DELETE'):
            self.assertEqual(self.pedir(metodo, numero, self.dona).status_code, 200)

    def confere_json(self, dados, campos, foto_url, arquivo):
        self.assertEqual(set(dados), campos)
        self.assertEqual(dados['foto_url'], foto_url)
        for valor in dados.values():
            self.assertNotIn(arquivo, str(valor))
            self.assertNotIn(self.raiz.name, str(valor))


class TestAmbiente(unittest.TestCase):
    def test_a1_pasta_temporaria_apagada_mesmo_com_falha(self):
        """Roda por dentro um teste que falha de propósito e um que quebra, e confere que nada sobrou."""
        pastas = []

        class DeProposito(FotoTestCase):
            def preparar(self):
                self.assertEqual(self.pedir('PUT', self.criar_denuncia(), self.dona).status_code, 200)
                pastas.append((self.raiz, self.raiz.is_dir(), len(self.arquivos())))

            def falha(self):
                self.preparar()
                self.fail('falha de propósito')

            def quebra(self):
                self.preparar()
                raise RuntimeError('erro de propósito')

        resultado = unittest.TestResult()
        unittest.TestSuite([DeProposito('falha'), DeProposito('quebra')]).run(resultado)
        self.assertEqual((len(resultado.failures), len(resultado.errors)), (1, 1), resultado.errors)
        self.assertIn('falha de propósito', resultado.failures[0][1])
        self.assertIn('erro de propósito', resultado.errors[0][1])
        self.assertEqual(len(pastas), 2)
        for pasta, existia, fotos in pastas:
            self.assertTrue(existia)
            self.assertEqual(fotos, 1)
            self.assertFalse(pasta.exists(), f'sobrou a pasta {pasta}')


if __name__ == '__main__':
    unittest.main()
