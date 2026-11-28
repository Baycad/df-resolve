import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { fonteDaFoto } from '../services/api';
import { cores, tipo } from './ui';

// Foto já enviada, lida do servidor com o token no cabeçalho (Fase 10).
export function FotoDenuncia({ token, fotoUrl, altura = 220, estilo }) {
  const [estado, setEstado] = useState('carregando'); // carregando | pronta | erro
  const fonte = fonteDaFoto(token, fotoUrl);
  if (!fonte) return null;
  return (
    <View style={[styles.moldura, { height: altura }, estilo]}>
      <Image
        source={fonte}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onLoad={() => setEstado('pronta')}
        onError={() => setEstado('erro')}
        accessible
        accessibilityLabel="Foto do local da denúncia"
      />
      {estado === 'carregando' ? <ActivityIndicator color={cores.primaria} /> : null}
      {estado === 'erro' ? <Text style={styles.erro}>Não foi possível carregar a foto.</Text> : null}
    </View>
  );
}

// Foto escolhida no aparelho, ainda não enviada.
export function FotoLocal({ uri, altura = 220 }) {
  return (
    <View style={[styles.moldura, { height: altura }]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessible
        accessibilityLabel="Foto escolhida para a denúncia"
      />
    </View>
  );
}

// Miniatura quadrada da lista.
export function MiniaturaFoto({ token, fotoUrl, tamanho = 64 }) {
  const fonte = fonteDaFoto(token, fotoUrl);
  if (!fonte) return null;
  return (
    <Image
      source={fonte}
      style={{ width: tamanho, height: tamanho, borderRadius: 12, backgroundColor: cores.superficiePressionada }}
      resizeMode="cover"
      importantForAccessibility="no"
    />
  );
}

// Espaço vazio com convite para adicionar a foto.
export function SemFoto() {
  return (
    <View style={[styles.moldura, styles.vazia]}>
      <Text style={styles.icone} importantForAccessibility="no">
        📷
      </Text>
      <Text style={styles.texto}>Uma foto ajuda a equipe a encontrar e entender o problema.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  moldura: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: cores.superficiePressionada,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vazia: { height: 140, gap: 6, padding: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: cores.borda },
  icone: { fontSize: 32 },
  texto: { fontSize: tipo.secundario, color: cores.textoSecundario, textAlign: 'center' },
  erro: { fontSize: tipo.secundario, color: cores.textoSecundario, textAlign: 'center', padding: 16 },
});
