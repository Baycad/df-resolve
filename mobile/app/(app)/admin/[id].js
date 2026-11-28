import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { FotoDenuncia } from '../../../components/Foto';
import {
  Botao,
  Carregando,
  cores,
  EstadoVazio,
  IconeCategoria,
  Mensagem,
  Secao,
  SeletorCategoria,
  SeloStatus,
  Tela,
  tipo,
} from '../../../components/ui';
import { useSessao } from '../../../contexts/sessao';
import { api, ErroApi, textoDoErro } from '../../../services/api';
import { iconeCategoria, rotuloCategoria, STATUS, textoLocalizacao } from '../../../utils/validacao';

const ICONES_STATUS = { Pendente: '⏳', 'Em análise': '🔍', Resolvida: '✅', Rejeitada: '⛔' };

function Leitura({ rotulo, valor }) {
  return (
    <View style={styles.leitura}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

// Gerenciar uma denúncia (Fase 10): o admin vê tudo e muda só o status.
export default function GerenciarDenuncia() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const idValido = typeof id === 'string' && /^\d+$/.test(id);
  const { token, sessaoExpirada } = useSessao();
  const [estado, setEstado] = useState(idValido ? 'carregando' : 'naoEncontrada');
  const [denuncia, setDenuncia] = useState(null);
  const [status, setStatus] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregar = useCallback(async () => {
    setEstado('carregando');
    setErro('');
    try {
      const d = await api.adminDetalhar(token, id);
      setDenuncia(d);
      setStatus(d.status);
      setEstado('pronto');
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada();
        return;
      }
      if (e instanceof ErroApi && e.status === 404) {
        setEstado('naoEncontrada');
        return;
      }
      setErro(textoDoErro(e));
      setEstado('erro');
    }
  }, [token, id, sessaoExpirada]);

  useEffect(() => {
    if (idValido) carregar();
  }, [idValido, carregar]);

  async function salvar() {
    if (salvando || status === denuncia.status) return;
    setSalvando(true);
    setErro('');
    setSucesso('');
    try {
      const d = await api.adminMudarStatus(token, id, status);
      setDenuncia(d);
      setStatus(d.status);
      setSucesso(`Status alterado para ${d.status}.`);
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada();
        return;
      }
      setErro(textoDoErro(e));
    }
    setSalvando(false);
  }

  if (estado === 'carregando') return <Carregando texto="Carregando denúncia..." />;

  if (estado !== 'pronto') {
    return (
      <View style={styles.centro}>
        <EstadoVazio
          icone={estado === 'erro' ? '📡' : '🔎'}
          titulo={estado === 'erro' ? 'Não deu para carregar' : 'Não encontrada'}
          texto={estado === 'erro' ? erro : 'Esta denúncia não existe mais.'}
        >
          <View style={styles.botaoVazio}>
            {estado === 'erro' ? (
              <Botao titulo="Tentar de novo" onPress={carregar} />
            ) : (
              <Botao titulo="Voltar ao painel" onPress={() => router.back()} />
            )}
          </View>
        </EstadoVazio>
      </View>
    );
  }

  const opcoes = STATUS.map((st) => ({ chave: st, rotulo: st, icone: ICONES_STATUS[st] }));

  return (
    <Tela>
      <Secao>
        <View style={styles.resumo}>
          <IconeCategoria icone={iconeCategoria(denuncia.categoria)} tamanho={56} />
          <View style={styles.flex}>
            <Text style={styles.numero}>
              Denúncia #{denuncia.id}
              {denuncia.autor ? ` · por ${denuncia.autor}` : ''}
            </Text>
            <Text style={styles.titulo}>{denuncia.titulo}</Text>
            <SeloStatus status={denuncia.status} />
          </View>
        </View>
      </Secao>
      {denuncia.foto_url ? <FotoDenuncia token={token} fotoUrl={denuncia.foto_url} altura={240} /> : null}
      <Secao titulo="Mudar status">
        <SeletorCategoria opcoes={opcoes} valor={status} onChange={setStatus} desabilitado={salvando} />
        <Mensagem>{erro}</Mensagem>
        <Mensagem tipo="sucesso">{sucesso}</Mensagem>
        <Botao
          titulo="Salvar status"
          onPress={salvar}
          carregando={salvando}
          desabilitado={status === denuncia.status}
        />
      </Secao>
      <Secao titulo="Detalhes">
        <Leitura rotulo="Categoria" valor={rotuloCategoria(denuncia.categoria) ?? 'Sem categoria'} />
        <Leitura rotulo="Endereço" valor={denuncia.endereco} />
        <Leitura rotulo="Descrição" valor={denuncia.descricao} />
        <Leitura
          rotulo="Localização"
          valor={textoLocalizacao(denuncia.latitude, denuncia.longitude) ?? 'Sem localização'}
        />
      </Secao>
    </Tela>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  centro: { flex: 1, justifyContent: 'center', backgroundColor: cores.fundoTela },
  botaoVazio: { alignSelf: 'stretch', marginTop: 8 },
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  numero: { fontSize: tipo.secundario, color: cores.textoSecundario },
  titulo: { fontSize: tipo.secao, fontWeight: '700', color: cores.texto },
  leitura: { gap: 4 },
  rotulo: { fontSize: tipo.rotulo, fontWeight: '600', color: cores.textoSecundario },
  valor: { fontSize: tipo.corpo, color: cores.texto },
});
