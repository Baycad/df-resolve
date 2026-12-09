// Foto da denúncia (Fase 10). Toda a conversa com o expo-image-picker fica aqui.
// Só é chamada com um toque da pessoa em "Tirar foto" ou "Escolher da galeria".
import * as ImagePicker from 'expo-image-picker';

// Igual a TAMANHO_MAXIMO em df_resolve/fotos.py. O servidor continua sendo a autoridade.
export const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

export const MENSAGENS_FOTO = {
  cameraNegada: 'Sem permissão para usar a câmera. Você pode escolher uma foto da galeria.',
  // V6: cita a Galeria, que continua funcionando; a tela mostra o link "Abrir configurações" junto.
  cameraBloqueada: 'A câmera está bloqueada para este app. Libere nas configurações ou escolha uma foto da Galeria.',
  grande: 'A foto ficou maior que 5 MB. Tente outra foto.',
  formato: 'Formato não aceito. Use uma foto JPEG ou PNG.',
  falha: 'Não foi possível abrir a câmera ou a galeria. Tente de novo.',
};

// Compressão no aparelho: qualidade 0,6 e recorte livre (V4): o editor deixa ajustar o enquadramento
// em qualquer proporção, inclusive em pé.
const OPCOES = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, exif: false };

// Nunca lança erro. Devolve { foto: { uri, mimeType, largura, altura } }, { cancelado: true } ou { aviso }.
export async function escolherFoto(origem) {
  try {
    let resultado;
    if (origem === 'camera') {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        return {
          aviso: permissao.canAskAgain === false ? MENSAGENS_FOTO.cameraBloqueada : MENSAGENS_FOTO.cameraNegada,
        };
      }
      resultado = await ImagePicker.launchCameraAsync(OPCOES);
    } else {
      // No Android 13 ou mais novo, a galeria usa o seletor do sistema e não pede permissão.
      resultado = await ImagePicker.launchImageLibraryAsync(OPCOES);
    }
    if (resultado.canceled || !resultado.assets?.length) return { cancelado: true };

    const asset = resultado.assets[0];
    const mimeType = asset.mimeType ?? (asset.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
    if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') return { aviso: MENSAGENS_FOTO.formato };
    if (asset.fileSize != null && asset.fileSize > TAMANHO_MAXIMO_FOTO) return { aviso: MENSAGENS_FOTO.grande };
    return { foto: { uri: asset.uri, mimeType, largura: asset.width, altura: asset.height } };
  } catch {
    return { aviso: MENSAGENS_FOTO.falha };
  }
}
