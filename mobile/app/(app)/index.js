import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CartaoDenuncia } from '../../components/CartaoDenuncia';
import { Botao, Carregando, cores, EstadoVazio, Filtro, tipo } from '../../components/ui';
import { useSessao } from '../../contexts/sessao';
import { api, ErroApi, textoDoErro } from '../../services/api';
import { STATUS } from '../../utils/validacao';

// Toques nos primeiros 500 ms depois de a lista voltar a ter foco são ignorados:
// costumam ser toques repetidos que sobraram da tela anterior (ressalva do C6).
const ESPERA_APOS_FOCO_MS = 500;
// Se a navegação não acontecer, a trava abre sozinha depois deste tempo.
const LIBERA_SEM_NAVEGACAO_MS = 1000;

export default function MinhasDenuncias() {
  const router = useRouter();
  const navigation = useNavigation();
  // Espaço da barra de navegação do Android (L1): vai no rodapé fixo, que é o último elemento da tela.
  const insets = useSafeAreaInsets();
  const { token, usuario, admin, sessaoExpirada } = useSessao();
  const [filtro, setFiltro] = useState(null); // null: todas
  const [estado, setEstado] = useState('carregando'); // carregando | pronto | erro
  const [denuncias, setDenuncias] = useState([]);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const jaCarregou = useRef(false);
  // Trava síncrona contra toque duplo: o segundo toque chegaria antes de a tela nova cobrir a lista.
  const navegando = useRef(false);
  const focoDesde = useRef(0);
  const temporizador = useRef(null);

  function cancelarTemporizador() {
    if (temporizador.current !== null) {
      clearTimeout(temporizador.current);
      temporizador.current = null;
    }
  }

  // Ao desmontar a tela, nenhum temporizador fica pendente.
  useEffect(() => cancelarTemporizador, []);

  function abrir(destino) {
    if (navegando.current) return;
    if (Date.now() - focoDesde.current < ESPERA_APOS_FOCO_MS) return;
    navegando.current = true;
    try {
      router.push(destino);
    } catch {
      navegando.current = false; // a navegação falhou: libera na hora
      return;
    }
    // Se a lista continuar em foco (a navegação não aconteceu), libera para não travar os cartões.
    // Um temporizador antigo nunca sobrevive: é cancelado aqui, no foco e ao desmontar.
    cancelarTemporizador();
    temporizador.current = setTimeout(() => {
      temporizador.current = null;
      if (navigation.isFocused()) navegando.current = false;
    }, LIBERA_SEM_NAVEGACAO_MS);
  }

  const carregar = useCallback(
    async (silencioso = false) => {
      if (silencioso) setAtualizando(true);
      else setEstado('carregando');
      try {
        const lista = await api.listarDenuncias(token);
        // Sem data no backend: o id maior é a denúncia mais recente.
        setDenuncias(Array.isArray(lista) ? [...lista].sort((a, b) => b.id - a.id) : []);
        setEstado('pronto');
        jaCarregou.current = true;
      } catch (e) {
        if (e instanceof ErroApi && e.status === 401) {
          await sessaoExpirada(); // o guard leva para o login
          return;
        }
        setErro(textoDoErro(e));
        setEstado('erro');
      } finally {
        setAtualizando(false);
      }
    },
    [token, sessaoExpirada],
  );

  // Carrega ao abrir e recarrega, sem tela de espera, ao voltar de outra tela.
  // Ao ganhar o foco, também libera a trava de navegação e cancela o temporizador pendente.
  useFocusEffect(
    useCallback(() => {
      cancelarTemporizador();
      navegando.current = false;
      focoDesde.current = Date.now();
      carregar(jaCarregou.current);
    }, [carregar]),
  );

  const filtradas = filtro ? denuncias.filter((d) => d.status === filtro) : denuncias;
  const contagem = (status) => denuncias.filter((d) => d.status === status).length;

  if (estado === 'carregando') {
    return <Carregando texto="Carregando denúncias..." />;
  }

  if (estado === 'erro') {
    return (
      <View style={[styles.tela, styles.padding]}>
        <EstadoVazio icone="📡" titulo="Não deu para carregar" texto={erro}>
          <View style={styles.botaoErro}>
            <Botao titulo="Tentar de novo" onPress={() => carregar()} />
          </View>
        </EstadoVazio>
      </View>
    );
  }

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.resumo}>
        <Text style={styles.ola}>{usuario ? `Olá, ${usuario}` : 'Olá'}</Text>
        <Text style={styles.subtitulo}>{fraseTotal(denuncias.length)}</Text>
        <View style={styles.numeros}>
          <Numero valor={contagem('Pendente') + contagem('Em análise')} rotulo="Em andamento" />
          <Numero valor={contagem('Resolvida')} rotulo="Resolvidas" />
          <Numero valor={contagem('Rejeitada')} rotulo="Rejeitadas" />
        </View>
      </View>
      {admin ? (
        <Pressable
          onPress={() => abrir('/admin')}
          accessibilityRole="button"
          accessibilityHint="Abre o painel com as denúncias de todos"
          android_ripple={{ color: cores.primariaClara }}
          style={({ pressed }) => [styles.faixaAdmin, pressed && styles.pressionado]}
        >
          <Text style={styles.iconeAdmin} importantForAccessibility="no">
            🛡️
          </Text>
          <View style={styles.flex}>
            <Text style={styles.tituloAdmin}>Painel do administrador</Text>
            <Text style={styles.textoAdmin}>Ver todas as denúncias e mudar o status</Text>
          </View>
          <Text style={styles.seta} importantForAccessibility="no">
            ›
          </Text>
        </Pressable>
      ) : null}
      {denuncias.length > 0 ? (
        <View style={styles.filtro}>
          <Filtro
            opcoes={[
              { chave: null, rotulo: 'Todas', total: denuncias.length },
              ...STATUS.map((st) => ({ chave: st, rotulo: st, total: contagem(st) })),
            ]}
            valor={filtro}
            onChange={setFiltro}
          />
        </View>
      ) : null}
    </View>
  );

  // O botão Nova denúncia fica num rodapé fixo, fora da lista: não rola com ela e fica embaixo,
  // ao alcance do polegar (princípio 1 do PRODUCT.md). O rodapé soma insets.bottom (L1).
  return (
    <View style={styles.tela}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.lista}
        data={filtradas}
        keyExtractor={(d) => String(d.id)}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => carregar(true)}
            colors={[cores.primaria]}
            tintColor={cores.primaria}
          />
        }
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={
          denuncias.length === 0 ? (
            <EstadoVazio
              icone="🏙️"
              titulo="Nenhuma denúncia ainda"
              texto="Viu um buraco, poste apagado ou lixo acumulado? Registre aqui e acompanhe a solução."
            />
          ) : (
            <EstadoVazio icone="🔎" titulo="Nada com esse status" texto="Escolha outro filtro acima." />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <CartaoDenuncia
              item={item}
              token={token}
              dica="Abre a denúncia para ver, editar ou excluir"
              onPress={() => abrir({ pathname: '/denuncia/[id]', params: { id: String(item.id) } })}
            />
          </View>
        )}
      />
      <View style={[styles.rodape, { paddingBottom: 12 + insets.bottom }]}>
        <Botao titulo="Nova denúncia" icone="＋" onPress={() => abrir('/nova')} />
      </View>
    </View>
  );
}

// Total na frase do topo (V3): as três caixas somam este número. Conta todas, nunca só as filtradas.
function fraseTotal(total) {
  if (total === 0) return 'Você ainda não registrou denúncias.';
  if (total === 1) return '1 denúncia registrada no DF.';
  return `${total} denúncias registradas no DF.`;
}

function Numero({ valor, rotulo }) {
  return (
    <View style={styles.numero}>
      <Text style={styles.valorNumero}>{valor}</Text>
      <Text style={styles.rotuloNumero}>{rotulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundoTela },
  flex: { flex: 1 },
  padding: { padding: 24 },
  botaoErro: { alignSelf: 'stretch', marginTop: 8 },
  lista: { paddingBottom: 16, flexGrow: 1 },
  cabecalho: { gap: 12, marginBottom: 12 },
  // Resumo no topo, emendado com o cabeçalho verde.
  resumo: {
    backgroundColor: cores.primaria,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 4,
  },
  ola: { fontSize: tipo.tituloTela, fontWeight: '700', color: cores.sobrePrimaria },
  subtitulo: { fontSize: tipo.secundario, color: cores.sobrePrimaria },
  numeros: { flexDirection: 'row', gap: 8, marginTop: 12 },
  // Com a fonte grande, o rótulo quebra em duas linhas: o textAlign centraliza cada linha e o
  // paddingHorizontal afasta o texto da borda da caixa.
  numero: {
    flex: 1,
    backgroundColor: cores.primariaEscura,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  valorNumero: { fontSize: tipo.secao, fontWeight: '700', color: cores.sobrePrimaria },
  rotuloNumero: { fontSize: tipo.ajuda, color: cores.sobrePrimariaSuave, textAlign: 'center' },
  faixaAdmin: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: cores.fundo,
    borderWidth: 1.5,
    borderColor: cores.primaria,
    overflow: 'hidden',
  },
  pressionado: { backgroundColor: cores.superficiePressionada },
  iconeAdmin: { fontSize: 28 },
  tituloAdmin: { fontSize: tipo.corpo, fontWeight: '700', color: cores.primaria },
  textoAdmin: { fontSize: tipo.secundario, color: cores.textoSecundario },
  seta: { fontSize: 28, color: cores.primaria },
  filtro: { marginTop: 4 },
  item: { paddingHorizontal: 16, marginBottom: 12 },
  rodape: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
    backgroundColor: cores.fundo,
  },
});
