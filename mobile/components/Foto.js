import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { api } from '../services/api';
import { cores, tipo } from './ui';

// Fotos já enviadas (Fase 10). O app baixa a foto com o token no cabeçalho (api.baixarFoto) e entrega
// ao <Image> um endereço data:. O <Image> do Expo Go não enviava o cabeçalho Authorization (F3: 401).

// Cache em memória, pela foto_url (o "v=" da URL muda quando a foto muda). Limite pequeno: cada foto
// fica como texto base64, cerca de 1,33 vez o tamanho do arquivo. Nunca vai para o disco.
const LIMITE_CACHE = 20;
const cache = new Map(); // foto_url -> data URI (o mais antigo sai primeiro)
const pendentes = new Map(); // foto_url -> Promise: duas telas não baixam a mesma foto ao mesmo tempo
let tokenDoCache = null; // trocou de conta (outro token): o cache é esvaziado
// Proporção (largura / altura) de cada foto já exibida, pela foto_url: ao reabrir a mesma denúncia,
// a moldura já nasce com a proporção certa e não pula (V4). Mesmo limite e mesma limpeza do cache.
const proporcoes = new Map();

// Foto inteira (V4): a moldura segue a proporção da foto, com resizeMode "contain" (nada é cortado).
// Enquanto a proporção não chega (onLoad), vale 4:3. Fotos mais altas que 3:4 ficam com faixas laterais,
// para a moldura não ocupar a tela toda.
const PROPORCAO_INICIAL = 4 / 3;
const PROPORCAO_MINIMA = 3 / 4;

function limitar(proporcao) {
  return Number.isFinite(proporcao) && proporcao > 0 ? Math.max(proporcao, PROPORCAO_MINIMA) : PROPORCAO_INICIAL;
}

// Largura / altura informadas pelo <Image> ao carregar, ou null.
function proporcaoDoEvento(evento) {
  const fonte = evento?.nativeEvent?.source;
  return fonte?.width > 0 && fonte?.height > 0 ? fonte.width / fonte.height : null;
}

function conferirDono(token) {
  if (token !== tokenDoCache) {
    cache.clear();
    pendentes.clear();
    proporcoes.clear();
    tokenDoCache = token;
  }
}

function guardarProporcao(fotoUrl, proporcao) {
  proporcoes.delete(fotoUrl);
  proporcoes.set(fotoUrl, proporcao);
  while (proporcoes.size > LIMITE_CACHE) proporcoes.delete(proporcoes.keys().next().value);
}

function guardar(fotoUrl, dataUri) {
  cache.delete(fotoUrl);
  cache.set(fotoUrl, dataUri);
  while (cache.size > LIMITE_CACHE) cache.delete(cache.keys().next().value);
}

function obterFoto(token, fotoUrl) {
  if (cache.has(fotoUrl)) return Promise.resolve(cache.get(fotoUrl));
  if (!pendentes.has(fotoUrl)) {
    const promessa = api
      .baixarFoto(token, fotoUrl)
      .then((dataUri) => {
        if (tokenDoCache === token) guardar(fotoUrl, dataUri);
        return dataUri;
      })
      .finally(() => {
        if (pendentes.get(fotoUrl) === promessa) pendentes.delete(fotoUrl);
      });
    pendentes.set(fotoUrl, promessa);
  }
  return pendentes.get(fotoUrl);
}

// { estado: 'carregando' | 'pronta' | 'erro', uri }. Sem foto_url ou sem token: 'erro'.
function useFoto(token, fotoUrl) {
  const [resultado, setResultado] = useState({ chave: null, estado: 'carregando', uri: null });

  useEffect(() => {
    if (!token || !fotoUrl) return undefined;
    conferirDono(token);
    if (cache.has(fotoUrl)) {
      setResultado({ chave: fotoUrl, estado: 'pronta', uri: cache.get(fotoUrl) });
      return undefined;
    }
    let ativo = true;
    setResultado({ chave: fotoUrl, estado: 'carregando', uri: null });
    obterFoto(token, fotoUrl).then(
      (uri) => {
        if (ativo) setResultado({ chave: fotoUrl, estado: 'pronta', uri });
      },
      () => {
        if (ativo) setResultado({ chave: fotoUrl, estado: 'erro', uri: null });
      },
    );
    return () => {
      ativo = false;
    };
  }, [token, fotoUrl]);

  if (!token || !fotoUrl) return { estado: 'erro', uri: null };
  // A foto_url mudou e o efeito ainda não rodou: nunca mostra a foto anterior.
  if (resultado.chave !== fotoUrl) return { estado: 'carregando', uri: null };
  return resultado;
}

// Foto já enviada, inteira, no detalhe e no painel do administrador.
export function FotoDenuncia({ token, fotoUrl, estilo }) {
  const { estado, uri } = useFoto(token, fotoUrl);
  const [falhaAoExibir, setFalhaAoExibir] = useState(null); // foto_url cuja imagem não decodificou
  const [medida, setMedida] = useState(null); // { fotoUrl, proporcao } da foto exibida agora
  if (!fotoUrl) return null;
  const erro = estado === 'erro' || falhaAoExibir === fotoUrl;
  const guardada = tokenDoCache === token ? proporcoes.get(fotoUrl) : undefined;
  const proporcao = medida?.fotoUrl === fotoUrl ? medida.proporcao : guardada;
  return (
    <View style={[styles.moldura, { width: '100%', aspectRatio: limitar(proporcao) }, estilo]}>
      {estado === 'pronta' && !erro ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          onLoad={(evento) => {
            const nova = proporcaoDoEvento(evento);
            if (nova == null) return;
            setMedida({ fotoUrl, proporcao: nova });
            if (tokenDoCache === token) guardarProporcao(fotoUrl, nova);
          }}
          onError={() => setFalhaAoExibir(fotoUrl)}
          accessible
          accessibilityLabel="Foto do local da denúncia"
        />
      ) : null}
      {estado === 'carregando' ? <ActivityIndicator color={cores.primaria} /> : null}
      {erro ? <Text style={styles.erro}>Não foi possível carregar a foto.</Text> : null}
    </View>
  );
}

// Foto escolhida no aparelho, ainda não enviada: inteira, como vai ser enviada (V4).
export function FotoLocal({ uri }) {
  const [medida, setMedida] = useState(null); // { uri, proporcao }
  const proporcao = medida?.uri === uri ? medida.proporcao : undefined;
  return (
    <View style={[styles.moldura, { width: '100%', aspectRatio: limitar(proporcao) }]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
        onLoad={(evento) => {
          const nova = proporcaoDoEvento(evento);
          if (nova != null) setMedida({ uri, proporcao: nova });
        }}
        accessible
        accessibilityLabel="Foto escolhida para a denúncia"
      />
    </View>
  );
}

// Miniatura quadrada da lista. Enquanto carrega (ou se falhar), fica só o quadrado de fundo.
export function MiniaturaFoto({ token, fotoUrl, tamanho = 64 }) {
  const { estado, uri } = useFoto(token, fotoUrl);
  if (!fotoUrl) return null;
  const quadrado = { width: tamanho, height: tamanho, borderRadius: 12, backgroundColor: cores.superficiePressionada };
  if (estado !== 'pronta') return <View style={quadrado} importantForAccessibility="no" />;
  return <Image source={{ uri }} style={quadrado} resizeMode="cover" importantForAccessibility="no" />;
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
