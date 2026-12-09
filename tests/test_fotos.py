"""Testes da limpeza de metadados de df_resolve/fotos.py, só com arquivos sintéticos (dados_fotos.py).

Importa só o df_resolve.fotos, que não abre o banco. Não importar df_resolve.app aqui: ele se liga ao
banco em uso já na importação.

Uso, a partir da raiz do projeto:
    .\\venv\\Scripts\\python.exe -I -m unittest discover -s tests -t . -v
"""
import struct
import unittest

from df_resolve import fotos
from tests.dados_fotos import (
    ADOBE, APP0, COM, COORDENADA_ZERO, DADOS, DADOS2, DHT, DHT2, DQT, EOI, IDAT, IEND, IHDR, JPEG_COMPLETO,
    JPEG_LIMPO, PNG_COMPLETO, PNG_LIMPO, SIG, SOF0, SOF2, SOI, SOS, exif,
)

IMAGEM = DQT + SOF0 + DHT + SOS + DADOS + EOI


class LimpezaTestCase(unittest.TestCase):
    def confere_sem_metadados(self, resultado):
        self.assertIsNotNone(resultado)
        for proibido in (b'SEGREDO', b'Mk1', b'Exif', COORDENADA_ZERO):
            self.assertNotIn(proibido, resultado)


class TestDados(unittest.TestCase):
    def test_d1_entradas_tem_metadados_e_gps_zero(self):
        """Sem isto, um arquivo de teste sem metadados faria os outros testes passarem à toa."""
        for nome, entrada in {'JPEG': JPEG_COMPLETO, 'PNG': PNG_COMPLETO}.items():
            for esperado in (b'SEGREDO-GPS', b'Mk1', COORDENADA_ZERO * 2):
                with self.subTest(arquivo=nome, esperado=esperado):
                    self.assertIn(esperado, entrada)
        self.assertEqual(fotos._orientacao(exif(6)[10:]), 6)


class TestLimparJpeg(LimpezaTestCase):
    def test_j1_remove_todos_os_metadados(self):
        """EXIF com GPS, XMP, MPF, IPTC, COM, JFXX e dados depois do EOI saem; JFIF, ICC e Adobe ficam."""
        resultado = fotos.limpar_jpeg(JPEG_COMPLETO)
        self.assertEqual(resultado, JPEG_LIMPO)
        self.confere_sem_metadados(resultado)

    def test_j2_orientacao_6_vira_exif_minimo(self):
        resultado = fotos.limpar_jpeg(SOI + APP0 + exif(6) + IMAGEM)
        minimo = fotos._exif_so_orientacao(6)
        self.assertEqual(resultado, SOI + APP0 + minimo + IMAGEM)
        tiff = minimo[10:]  # sem FF E1, tamanho e "Exif\0\0"
        self.assertEqual(fotos._orientacao(tiff), 6)
        self.assertEqual(struct.unpack('>H', tiff[8:10])[0], 1, 'o EXIF mínimo deve ter uma única tag')
        for proibido in (b'Mk1', b'SEGREDO', COORDENADA_ZERO):
            self.assertNotIn(proibido, resultado)

    def test_j2b_orientacao_1_fica_sem_exif(self):
        self.assertEqual(fotos.limpar_jpeg(SOI + APP0 + exif(1) + IMAGEM), SOI + APP0 + IMAGEM)

    def test_j3_progressivo_com_metadados_entre_os_sos(self):
        comeco = SOI + APP0 + DQT + SOF2 + DHT + SOS + DADOS + DHT2
        fim = SOS + DADOS2 + EOI
        self.assertEqual(fotos.limpar_jpeg(comeco + exif(1) + COM + fim), comeco + fim)

    def test_j4_exif_antes_do_jfif(self):
        resultado = fotos.limpar_jpeg(SOI + exif(3) + APP0 + IMAGEM)
        self.assertEqual(resultado, SOI + APP0 + fotos._exif_so_orientacao(3) + IMAGEM)

    def test_j4b_sem_jfif_exif_minimo_depois_do_soi(self):
        resultado = fotos.limpar_jpeg(SOI + exif(8) + ADOBE + IMAGEM)
        self.assertEqual(resultado, SOI + fotos._exif_so_orientacao(8) + ADOBE + IMAGEM)

    def test_j5_preenchimento_ff(self):
        """No cabeçalho o preenchimento sai; nos dados da imagem, que nunca são mexidos, ele fica."""
        corpo = DQT + SOF0 + DHT + SOS + DADOS + b'\xff\xff' + EOI
        resultado = fotos.limpar_jpeg(SOI + b'\xff\xff' + APP0 + b'\xff\xff\xff' + exif(1) + corpo)
        self.assertEqual(resultado, SOI + APP0 + corpo)

    def test_j6_marcadores_sem_tamanho(self):
        entrada = SOI + APP0 + DQT + b'\xff\x01' + SOF0 + DHT + SOS + DADOS + EOI
        self.assertEqual(fotos.limpar_jpeg(entrada), entrada)

    def test_j7_recusa_arquivo_ilegivel(self):
        base = SOI + APP0 + IMAGEM
        self.assertEqual(fotos.limpar_jpeg(base), base, 'a base, sem defeito, deve ser aceita')
        casos = {
            'cortado no meio de um bloco': base[:len(SOI + APP0) + 10],
            'sem EOI': base[:-2],
            'EOI antes do SOS': SOI + APP0 + DQT + SOF0 + EOI,
            'SOS sem SOF': SOI + APP0 + DQT + DHT + SOS + DADOS + EOI,
            'segundo SOI': SOI + APP0 + SOI + IMAGEM,
            '0xFF00 no cabeçalho': SOI + APP0 + b'\xff\x00' + IMAGEM,
            'tamanho de bloco menor que 2': SOI + b'\xff\xe1\x00\x01' + SOF0 + DHT + SOS + DADOS + EOI,
            'tamanho além do fim do arquivo': SOI + b'\xff\xe1\xff\xff' + b'x' * 10,
            'lixo onde devia haver marcador': SOI + APP0 + b'\x00\x00' + DQT,
            'não é JPEG': b'GIF89a' + bytes(20),
        }
        for nome, entrada in casos.items():
            with self.subTest(nome):
                self.assertIsNone(fotos.limpar_jpeg(entrada))


class TestLimparPng(LimpezaTestCase):
    def test_p1_so_ficam_os_blocos_permitidos(self):
        resultado = fotos.limpar_png(PNG_COMPLETO)
        self.assertEqual(resultado, PNG_LIMPO)
        self.confere_sem_metadados(resultado)
        for tipo in (b'caBX', b'prVt', b'eXIf'):
            self.assertNotIn(tipo, resultado)

    def test_p2_recusa_arquivo_ilegivel(self):
        base = SIG + IHDR + IDAT + IEND
        self.assertEqual(fotos.limpar_png(base), base, 'a base, sem defeito, deve ser aceita')
        ihdr_crc_errado = IHDR[:-1] + bytes([IHDR[-1] ^ 0xFF])
        casos = {
            'CRC errado': SIG + ihdr_crc_errado + IDAT + IEND,
            'sem IEND': SIG + IHDR + IDAT,
            'primeiro bloco não é IHDR': SIG + IDAT + IHDR + IEND,
            'bloco cortado': (SIG + IHDR + IDAT)[:-3],
        }
        for nome, entrada in casos.items():
            with self.subTest(nome):
                self.assertIsNone(fotos.limpar_png(entrada))


class TestSemMetadados(unittest.TestCase):
    def test_s1_escolhe_a_limpeza_pelo_tipo(self):
        self.assertEqual(fotos.sem_metadados(JPEG_COMPLETO, '.jpg'), JPEG_LIMPO)
        self.assertEqual(fotos.sem_metadados(PNG_COMPLETO, '.png'), PNG_LIMPO)


if __name__ == '__main__':
    unittest.main()
