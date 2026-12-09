import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CartaoDenuncia } from '../../../components/CartaoDenuncia';
import { Botao, Carregando, cores, EstadoVazio, Filtro, tipo } from '../../../components/ui';
import { useSessao } from '../../../contexts/sessao';
import { api, ErroApi, textoDoErro } from '../../../services/api';
import { STATUS } from '../../../utils/validacao';

// Painel do administrador (Fase 10): todas as denúncias, de todas as contas, com filtro por status.
// A lista vem inteira do servidor (já em ordem de id decrescente) e o filtro é feito no aparelho,
// para os números de cada filtro aparecerem sem outra requisição.
export default function PainelAdmin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, sessaoExpirada } = useSessao();
  const [estado, setEstado] = useState('carregando'); // carregando | pronto | erro
  const [denuncias, setDenuncias] = useState([]);
  const [filtro, setFiltro] = useState('Pendente'); // começa no que precisa de atenção
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const jaCarregou = useRef(false);
  const navegando = useRef(false);

  const carregar = useCallback(
    async (silencioso = false) => {
      if (silencioso) setAtualizando(true);
      else setEstado('carregando');
      try {
        const lista = await api.adminListar(token);
        setDenuncias(Array.isArray(lista) ? lista : []);
        setEstado('pronto');
        jaCarregou.current = true;
      } catch (e) {
        if (e instanceof ErroApi && e.status === 401) {
          await sessaoExpirada();
          return;
        }
        setErro(
          e instanceof ErroApi && e.status === 403
            ? 'Sua conta não tem acesso ao painel. Saia e entre de novo se isso mudou.'
            : textoDoErro(e),
        );
        setEstado('erro');
      } finally {
        setAtualizando(false);
      }
    },
    [token, sessaoExpirada],
  );

  useFocusEffect(
    useCallback(() => {
      navegando.current = false;
      carregar(jaCarregou.current);
    }, [carregar]),
  );

  function abrir(id) {
    if (navegando.current) return;
    navegando.current = true;
    router.push({ pathname: '/admin/[id]', params: { id: String(id) } });
  }

  if (estado === 'carregando') return <Carregando texto="Carregando todas as denúncias..." />;

  if (estado === 'erro') {
    return (
      <View style={styles.tela}>
        <EstadoVazio icone="📡" titulo="Não deu para carregar" texto={erro}>
          <View style={styles.botaoErro}>
            <Botao titulo="Tentar de novo" onPress={() => carregar()} />
          </View>
        </EstadoVazio>
      </View>
    );
  }

  const contagem = (st) => denuncias.filter((d) => d.status === st).length;
  const filtradas = filtro ? denuncias.filter((d) => d.status === filtro) : denuncias;

  return (
    <View style={styles.tela}>
      <FlatList
        data={filtradas}
        keyExtractor={(d) => String(d.id)}
        // E2: o fim da lista soma a barra de navegação do Android (borda a borda), como a Tela (L1).
        contentContainerStyle={[styles.lista, { paddingBottom: 24 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => carregar(true)}
            colors={[cores.primaria]}
            tintColor={cores.primaria}
          />
        }
        ListHeaderComponent={
          <View style={styles.cabecalho}>
            <View style={styles.faixa}>
              <Text style={styles.titulo}>{qtd(denuncias.length, 'denúncia', 'denúncias')} no DF</Text>
              <Text style={styles.subtitulo}>
                {qtd(contagem('Pendente'), 'pendente', 'pendentes')} · {contagem('Em análise')} em análise
              </Text>
              <Text style={styles.subtitulo}>
                {qtd(contagem('Resolvida'), 'resolvida', 'resolvidas')} ·{' '}
                {qtd(contagem('Rejeitada'), 'rejeitada', 'rejeitadas')}
              </Text>
            </View>
            <Filtro
              opcoes={[
                ...STATUS.map((st) => ({ chave: st, rotulo: st, total: contagem(st) })),
                { chave: null, rotulo: 'Todas', total: denuncias.length },
              ]}
              valor={filtro}
              onChange={setFiltro}
            />
          </View>
        }
        ListEmptyComponent={
          <EstadoVazio
            icone="✅"
            titulo={filtro ? `Nenhuma denúncia ${filtro.toLowerCase()}` : 'Nenhuma denúncia'}
            texto={filtro === 'Pendente' ? 'Tudo em dia por aqui.' : undefined}
          />
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <CartaoDenuncia
              item={item}
              token={token}
              mostrarAutor
              dica="Abre a denúncia para mudar o status"
              onPress={() => abrir(item.id)}
            />
          </View>
        )}
      />
    </View>
  );
}

// Número com a palavra no singular ou no plural: "1 resolvida", "37 pendentes".
function qtd(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundoTela },
  botaoErro: { alignSelf: 'stretch', marginTop: 8 },
  lista: { flexGrow: 1 }, // paddingBottom no FlatList, com insets.bottom (E2)
  cabecalho: { gap: 12, marginBottom: 12 },
  faixa: {
    backgroundColor: cores.primaria,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 4,
  },
  titulo: { fontSize: tipo.secao, fontWeight: '700', color: cores.sobrePrimaria },
  subtitulo: { fontSize: tipo.secundario, color: cores.sobrePrimaria },
  item: { paddingHorizontal: 16, marginBottom: 12 },
});
