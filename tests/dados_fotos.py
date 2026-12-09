"""Arquivos sintéticos (JPEG e PNG) para os testes da limpeza de metadados. Nenhuma foto real.

O repositório é público: aqui só entram dados inventados. O GPS do EXIF é sempre 0,0.
Os metadados levam textos-sentinela (SEGREDO-... e "Mk1" como fabricante), para os testes conferirem
que nada sobrou. Os dados da imagem são bytes inventados: servem para conferir a estrutura do arquivo,
não para abrir num visualizador.
"""
import struct
import zlib


# ------------------------------------------------------------------
# JPEG
# ------------------------------------------------------------------
def seg(marcador, corpo):
    return bytes([0xFF, marcador]) + struct.pack('>H', len(corpo) + 2) + corpo


# Três frações (graus, minutos e segundos), todas 0/1: latitude 0 e longitude 0.
COORDENADA_ZERO = struct.pack('<6I', 0, 1, 0, 1, 0, 1)


def exif(orientacao):
    """EXIF little-endian com Orientation, Make ("Mk1"), um IFD de GPS em 0,0 e um texto-sentinela."""
    inicio_gps = 8 + 2 + 3 * 12 + 4  # cabeçalho TIFF e IFD0 com 3 tags
    inicio_coordenadas = inicio_gps + 2 + 5 * 12 + 4  # IFD de GPS com 5 tags
    ifd0 = struct.pack('<H', 3)
    ifd0 += struct.pack('<HHI', 0x010F, 2, 4) + b'Mk1\x00'  # Make
    ifd0 += struct.pack('<HHIHH', 0x0112, 3, 1, orientacao, 0)  # Orientation
    ifd0 += struct.pack('<HHII', 0x8825, 4, 1, inicio_gps)  # posição do IFD de GPS
    ifd0 += struct.pack('<I', 0)
    gps = struct.pack('<H', 5)
    gps += struct.pack('<HHI', 0x0000, 1, 4) + b'\x02\x03\x00\x00'  # GPSVersionID
    gps += struct.pack('<HHI', 0x0001, 2, 2) + b'N\x00\x00\x00'  # GPSLatitudeRef
    gps += struct.pack('<HHII', 0x0002, 5, 3, inicio_coordenadas)  # GPSLatitude
    gps += struct.pack('<HHI', 0x0003, 2, 2) + b'E\x00\x00\x00'  # GPSLongitudeRef
    gps += struct.pack('<HHII', 0x0004, 5, 3, inicio_coordenadas + len(COORDENADA_ZERO))  # GPSLongitude
    gps += struct.pack('<I', 0)
    tiff = b'II*\x00' + struct.pack('<I', 8) + ifd0 + gps + COORDENADA_ZERO * 2 + b'SEGREDO-GPS'
    return seg(0xE1, b'Exif\x00\x00' + tiff)


SOI, EOI = b'\xff\xd8', b'\xff\xd9'
APP0 = seg(0xE0, b'JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00')
JFXX = seg(0xE0, b'JFXX\x00SEGREDO-JFXX')
ICC = seg(0xE2, b'ICC_PROFILE\x00\x01\x01perfil')
MPF = seg(0xE2, b'MPF\x00SEGREDO-MPF')
XMP = seg(0xE1, b'http://ns.adobe.com/xap/1.0/\x00SEGREDO-XMP')
IPTC = seg(0xED, b'Photoshop 3.0\x00SEGREDO-IPTC')
COM = seg(0xFE, b'SEGREDO-COM')
ADOBE = seg(0xEE, b'Adobe\x00\x64\x00\x00\x00\x00\x01')
DQT = seg(0xDB, b'\x00' + bytes(range(64)))
SOF0 = seg(0xC0, b'\x08\x00\x10\x00\x10\x01\x01\x11\x00')  # baseline
SOF2 = seg(0xC2, b'\x08\x00\x10\x00\x10\x01\x01\x11\x00')  # progressivo
DHT = seg(0xC4, b'\x00' + bytes(16))
DHT2 = seg(0xC4, b'\x10' + bytes(16))
SOS = seg(0xDA, b'\x01\x01\x00\x00\x3f\x00')
DADOS = b'\x12\x34\xff\x00\x56\xff\xd0\x78\xff\xd7\x9a'  # com 0xFF escapado e marcadores RST
DADOS2 = b'\xab\xcd\xff\x00\xef'
FIM_EXTRA = b'SEGREDO-DEPOIS-DO-FIM'

JPEG_COMPLETO = (SOI + APP0 + exif(1) + XMP + ICC + MPF + IPTC + COM + JFXX + ADOBE + DQT + SOF0 + DHT + SOS
                 + DADOS + EOI + FIM_EXTRA)
JPEG_LIMPO = SOI + APP0 + ICC + ADOBE + DQT + SOF0 + DHT + SOS + DADOS + EOI
JPEG_CORTADO = JPEG_COMPLETO[:len(SOI + APP0) + 10]


# ------------------------------------------------------------------
# PNG
# ------------------------------------------------------------------
def bloco(tipo, conteudo):
    crc = zlib.crc32(tipo + conteudo) & 0xFFFFFFFF
    return struct.pack('>I', len(conteudo)) + tipo + conteudo + struct.pack('>I', crc)


SIG = b'\x89PNG\r\n\x1a\n'
IHDR = bloco(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0))
ICCP = bloco(b'iCCP', b'perfil\x00\x00' + zlib.compress(b'x'))
IDAT = bloco(b'IDAT', zlib.compress(b'\x00\x00\x00\x00'))
IEND = bloco(b'IEND', b'')
TEXTOS = (bloco(b'tEXt', b'Author\x00SEGREDO-tEXt') + bloco(b'zTXt', b'c\x00\x00' + zlib.compress(b'SEGREDO'))
          + bloco(b'iTXt', b'XML:com.adobe.xmp\x00\x00\x00\x00\x00SEGREDO-iTXt') + bloco(b'eXIf', exif(1)[10:])
          + bloco(b'tIME', b'\x07\xd0\x01\x01\x00\x00\x00'))
# Blocos desconhecidos: caBX (manifesto C2PA) e um bloco privado de outro programa. Devem sair.
DESCONHECIDOS = bloco(b'caBX', b'SEGREDO-C2PA') + bloco(b'prVt', b'SEGREDO-PRIVADO')
# Blocos permitidos além de IHDR, iCCP, IDAT e IEND: devem ficar.
PERMITIDOS_EXTRAS = (bloco(b'sRGB', b'\x00') + bloco(b'gAMA', struct.pack('>I', 45455))
                     + bloco(b'pHYs', struct.pack('>IIB', 2835, 2835, 1)))

PNG_COMPLETO = SIG + IHDR + ICCP + PERMITIDOS_EXTRAS + TEXTOS + DESCONHECIDOS + IDAT + IEND + FIM_EXTRA
PNG_LIMPO = SIG + IHDR + ICCP + PERMITIDOS_EXTRAS + IDAT + IEND
