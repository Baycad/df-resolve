import { Pressable, StyleSheet, Text, View } from 'react-native';

import { iconeCategoria, rotuloCategoria } from '../utils/validacao';
import { MiniaturaFoto } from './Foto';
import { cores, IconeCategoria, SeloStatus, sombra, tipo } from './ui';

// Cartão de uma denúncia na lista do cidadão e no Painel do admin (Fase 10).
// autor: mostra quem registrou (só no Painel).
export function CartaoDenuncia({ item, onPress, token, mostrarAutor = false, dica }) {
  // Denúncia antiga, sem categoria: só o alfinete, sem rótulo.
  const categoria = rotuloCategoria(item.categoria);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={dica}
      android_ripple={{ color: cores.primariaClara }}
      style={({ pressed }) => [styles.cartao, pressed && styles.pressionado]}
    >
      <View style={styles.linha}>
        <IconeCategoria icone={iconeCategoria(item.categoria)} />
        <View style={styles.meio}>
          {categoria ? <Text style={styles.categoria}>{categoria}</Text> : null}
          <Text style={styles.titulo} numberOfLines={2}>
            {item.titulo}
          </Text>
          <Text style={styles.endereco} numberOfLines={1}>
            📍 {item.endereco}
          </Text>
        </View>
        {item.foto_url ? <MiniaturaFoto token={token} fotoUrl={item.foto_url} /> : null}
      </View>
      <Text style={styles.descricao} numberOfLines={2}>
        {item.descricao}
      </Text>
      <View style={styles.rodape}>
        <SeloStatus status={item.status} />
        <Text style={styles.numero}>
          {mostrarAutor && item.autor ? `por ${item.autor} · ` : ''}#{item.id}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.fundo,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    overflow: 'hidden',
    ...sombra,
  },
  pressionado: { backgroundColor: cores.superficiePressionada },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  meio: { flex: 1, gap: 2 },
  categoria: { fontSize: tipo.ajuda, fontWeight: '700', color: cores.primaria, textTransform: 'uppercase' },
  titulo: { fontSize: tipo.corpo, fontWeight: '700', color: cores.texto },
  endereco: { fontSize: tipo.secundario, color: cores.textoSecundario },
  descricao: { fontSize: tipo.secundario, color: cores.texto },
  rodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  numero: { flexShrink: 1, fontSize: tipo.ajuda, color: cores.textoSecundario, textAlign: 'right' },
});
