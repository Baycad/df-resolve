import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { FotoDenuncia, FotoLocal, SemFoto } from '../../../components/Foto';
import {
  Botao,
  Campo,
  Carregando,
  cores,
  EstadoVazio,
  IconeCategoria,
  Link,
  LinkConfiguracoes,
  Mensagem,
  Secao,
  SeletorCategoria,
  SeloStatus,
  Tela,
  tipo,
} from '../../../components/ui';
import { useSessao } from '../../../contexts/sessao';
import { api, ErroApi, textoDoErro } from '../../../services/api';
import { escolherFoto, MENSAGENS_FOTO } from '../../../utils/foto';
import { MENSAGENS_LOCALIZACAO, obterLocalizacao } from '../../../utils/localizacao';
import {
  CAMPOS_DENUNCIA,
  CATEGORIAS,
  iconeCategoria,
  rotuloCategoria,
  tamanho,
  textoLocalizacao,
  validarDenuncia,
  validarLocalizacao,
} from '../../../utils/validacao';

// Igual a STATUS_EDITAVEL em df_resolve/routes/denuncia_routes.py.
const STATUS_EDITAVEL = 'Pendente';
const NAO_ENCONTRADA = 'Denúncia não encontrada. Ela pode ter sido excluída.';
const STATUS_MUDOU = 'O status desta denúncia mudou e as alterações não foram salvas.';
// Nota da tela só para leitura: diz à pessoa por que não dá para alterar.
const NOTAS_LEITURA = {
  'Em análise': 'Sua denúncia está em análise pela equipe e não pode ser alterada.',
  Resolvida: 'Esta denúncia foi resolvida e não pode ser alterada. Se o problema voltar, registre uma nova.',
  Rejeitada: 'Esta denúncia foi encerrada e não pode ser alterada.',
};
const NOTA_LEITURA_PADRAO = 'Esta denúncia não pode ser alterada.';
const SEM_CATEGORIA = 'Sem categoria';
const SEM_LOCALIZACAO = 'Sem localização';

// null quando a denúncia não tem o par completo; senão { latitude, longitude }.
function localizacaoDe(d) {
  return d && d.latitude != null && d.longitude != null ? { latitude: d.latitude, longitude: d.longitude } : null;
}

function contador(valor, campo) {
  return `${tamanho(valor.trim())}/${CAMPOS_DENUNCIA[campo].limite}`;
}

function Leitura({ rotulo, valor }) {
  return (
    <View style={styles.leitura}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

// Topo da tela: ícone da categoria, número e status em selo (texto e cor).
function Resumo({ denuncia }) {
  return (
    <View style={styles.resumo}>
      <IconeCategoria icone={iconeCategoria(denuncia.categoria)} tamanho={56} />
      <View style={styles.flex}>
        <Text style={styles.numero}>Denúncia #{denuncia.id}</Text>
        <Text style={styles.rotuloStatus}>Status</Text>
        <SeloStatus status={denuncia.status} />
      </View>
    </View>
  );
}

// Passos do acompanhamento: mostra em que ponto a denúncia está.
// Resolvida é o estado final: o último passo também aparece concluído (✓).
const PASSOS = ['Pendente', 'Em análise', 'Resolvida'];
function Andamento({ status }) {
  if (status === 'Rejeitada') {
    return <Mensagem tipo="aviso">A equipe analisou e não vai atender esta denúncia.</Mensagem>;
  }
  const atual = PASSOS.indexOf(status);
  const concluidos = status === 'Resolvida' ? PASSOS.length : atual;
  return (
    <View style={styles.passos} accessible accessibilityLabel={`Andamento: ${status}`}>
      {PASSOS.map((passo, i) => (
        <View key={passo} style={styles.passo}>
          <View style={[styles.bolinha, i <= atual && styles.bolinhaFeita]}>
            <Text style={[styles.textoBolinha, i <= atual && styles.textoBolinhaFeita]}>{i < concluidos ? '✓' : i + 1}</Text>
          </View>
          <Text style={[styles.textoPasso, i === atual && styles.textoPassoAtual]}>{passo}</Text>
        </View>
      ))}
    </View>
  );
}

export default function DetalheDenuncia() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  // Só ids numéricos vão ao servidor (um id não inteiro daria 404 ou 405, pela rota estática).
  const idValido = typeof id === 'string' && /^\d+$/.test(id);
  const { token, sessaoExpirada } = useSessao();

  const [estado, setEstado] = useState(idValido ? 'carregando' : 'naoEncontrada'); // carregando | pronto | erro | naoEncontrada
  const [original, setOriginal] = useState(null);
  const [categoria, setCategoria] = useState(null); // null: denúncia antiga, sem categoria
  const [titulo, setTitulo] = useState('');
  const [endereco, setEndereco] = useState('');
  const [descricao, setDescricao] = useState('');
  const [localizacao, setLocalizacao] = useState(null); // null ou { latitude, longitude }
  const [obtendoLocal, setObtendoLocal] = useState(false);
  const [avisoLocal, setAvisoLocal] = useState('');
  const [ocupado, setOcupado] = useState(null); // null | 'salvando' | 'excluindo'
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  // Foto (Fase 10): enviada ou removida na hora, separada do Salvar.
  const [fotoNova, setFotoNova] = useState(null); // foto escolhida enquanto envia
  const [fotoOcupada, setFotoOcupada] = useState(false);
  const [avisoFoto, setAvisoFoto] = useState('');
  // Trava síncrona contra toques repetidos, comum ao Salvar e ao Excluir.
  const travado = useRef(false);
  const obtendo = useRef(false); // a mesma ideia, para o "Usar minha localização"
  const campoEndereco = useRef(null);
  const campoDescricao = useRef(null);

  const carregar = useCallback(async () => {
    if (!token) return; // sessão encerrada: o guard já está tirando o usuário desta tela
    setEstado('carregando');
    setErro('');
    try {
      const d = await api.detalharDenuncia(token, id);
      setOriginal(d);
      setCategoria(d.categoria ?? null);
      setTitulo(d.titulo ?? '');
      setEndereco(d.endereco ?? '');
      setDescricao(d.descricao ?? '');
      setLocalizacao(localizacaoDe(d));
      setAvisoLocal('');
      setEstado('pronto');
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada(); // o guard leva para o login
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

  function voltar() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // Só os campos que mudaram vão no PATCH, já sem espaços nas pontas.
  // O original também é comparado sem espaços, para um dado antigo com espaços não contar como alteração.
  // A categoria é comparada sem trim. Sem escolha numa denúncia antiga (null), ela nem vai no PATCH (D3);
  // e não existe como voltar a "sem categoria" (E-a).
  // A localização vai sempre em par, e só se mudou: um par novo, ou os dois null para remover (C1).
  const valores = { titulo, endereco, descricao };
  const alterados = {};
  if (original) {
    if (categoria !== null && categoria !== (original.categoria ?? null)) alterados.categoria = categoria;
    for (const campo of Object.keys(CAMPOS_DENUNCIA)) {
      const valor = valores[campo].trim();
      if (valor !== (original[campo] ?? '').trim()) alterados[campo] = valor;
    }
    const antes = localizacaoDe(original);
    if (localizacao?.latitude !== antes?.latitude || localizacao?.longitude !== antes?.longitude) {
      alterados.latitude = localizacao ? localizacao.latitude : null;
      alterados.longitude = localizacao ? localizacao.longitude : null;
    }
  }
  const temAlteracao = Object.keys(alterados).length > 0;
  const editavel = original?.status === STATUS_EDITAVEL;

  async function usarLocalizacao() {
    if (obtendo.current) return;
    obtendo.current = true;
    setObtendoLocal(true);
    setAvisoLocal('');
    // obterLocalizacao nunca lança erro: devolve { localizacao } ou { aviso }.
    const resultado = await obterLocalizacao();
    if (resultado.aviso) setAvisoLocal(resultado.aviso);
    else setLocalizacao(resultado.localizacao);
    obtendo.current = false;
    setObtendoLocal(false);
  }

  function removerLocalizacao() {
    setLocalizacao(null);
    setAvisoLocal('');
  }

  // 409 na troca ou na remoção da foto: o status mudou depois que a tela abriu. Recarrega e mostra só
  // para leitura, com o aviso (carregar não o apaga).
  async function recarregarAposMudancaDeStatus() {
    setAviso(STATUS_MUDOU);
    setFotoOcupada(false);
    setFotoNova(null);
    await carregar();
  }

  async function trocarFoto(origem) {
    if (fotoOcupada || travado.current) return;
    setAvisoFoto('');
    const resultado = await escolherFoto(origem);
    if (resultado.aviso) {
      setAvisoFoto(resultado.aviso);
      return;
    }
    if (!resultado.foto) return;
    setFotoOcupada(true);
    setFotoNova(resultado.foto);
    try {
      const d = await api.enviarFoto(token, id, resultado.foto);
      setOriginal((antes) => ({ ...antes, foto_url: d.foto_url }));
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada();
        return;
      }
      if (e instanceof ErroApi && e.status === 409) {
        await recarregarAposMudancaDeStatus();
        return;
      }
      setAvisoFoto(textoDoErro(e));
    }
    setFotoNova(null);
    setFotoOcupada(false);
  }

  async function removerFoto() {
    if (fotoOcupada || travado.current) return;
    setAvisoFoto('');
    setFotoOcupada(true);
    try {
      await api.removerFoto(token, id);
      setOriginal((antes) => ({ ...antes, foto_url: null }));
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada();
        return;
      }
      if (e instanceof ErroApi && e.status === 409) {
        await recarregarAposMudancaDeStatus();
        return;
      }
      setAvisoFoto(textoDoErro(e));
    }
    setFotoOcupada(false);
  }

  function confirmarRemocaoFoto() {
    Alert.alert('Remover foto', 'A foto será apagada desta denúncia.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: removerFoto },
    ]);
  }

  // Falha no Salvar ou no Excluir.
  async function tratarFalha(e) {
    if (e instanceof ErroApi && e.status === 401) {
      await sessaoExpirada(); // o guard leva para o login
      return;
    }
    travado.current = false;
    setOcupado(null);
    if (e instanceof ErroApi && e.status === 404) {
      setEstado('naoEncontrada');
      return;
    }
    if (e instanceof ErroApi && e.status === 409) {
      // O status mudou depois que a tela abriu: recarrega e mostra só para leitura.
      setAviso(STATUS_MUDOU);
      await carregar();
      return;
    }
    setErro(textoDoErro(e)); // os dados digitados continuam nos campos
  }

  async function salvar() {
    if (travado.current) return;
    if (!temAlteracao) {
      setErro('Nada foi alterado.'); // o botão já fica desativado; nunca envia corpo vazio
      return;
    }
    travado.current = true;
    const problema = validarDenuncia(alterados, { edicao: true }) ?? validarLocalizacao(localizacao);
    if (problema) {
      setErro(problema);
      travado.current = false;
      return;
    }
    setErro('');
    setOcupado('salvando');
    try {
      await api.editarDenuncia(token, id, alterados);
    } catch (e) {
      await tratarFalha(e);
      return;
    }
    voltar(); // a lista recarrega ao ganhar o foco
  }

  async function excluir() {
    if (travado.current) return;
    travado.current = true;
    setErro('');
    setOcupado('excluindo');
    try {
      await api.excluirDenuncia(token, id);
    } catch (e) {
      await tratarFalha(e);
      return;
    }
    voltar();
  }

  function confirmarExclusao() {
    if (travado.current) return;
    Alert.alert(
      'Excluir denúncia',
      `Excluir "${original.titulo}"? Esta ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: excluir },
      ],
      { cancelable: true },
    );
  }

  if (estado === 'carregando') {
    return <Carregando texto="Carregando denúncia..." />;
  }

  if (estado === 'naoEncontrada') {
    return (
      <View style={styles.centro}>
        <EstadoVazio icone="🔎" titulo="Não encontrada" texto={NAO_ENCONTRADA}>
          <View style={styles.botaoVazio}>
            <Botao titulo="Voltar para a lista" onPress={voltar} />
          </View>
        </EstadoVazio>
      </View>
    );
  }

  if (estado === 'erro') {
    return (
      <View style={styles.centro}>
        <EstadoVazio icone="📡" titulo="Não deu para carregar" texto={erro}>
          <View style={styles.botaoVazio}>
            <Botao titulo="Tentar de novo" onPress={carregar} />
          </View>
        </EstadoVazio>
      </View>
    );
  }

  if (!editavel) {
    return (
      <Tela>
        {aviso ? <Mensagem>{aviso}</Mensagem> : null}
        <Secao>
          <Resumo denuncia={original} />
          <Andamento status={original.status} />
        </Secao>
        {original.foto_url ? <FotoDenuncia token={token} fotoUrl={original.foto_url} /> : null}
        <Secao titulo="Detalhes">
          <Leitura rotulo="Categoria" valor={rotuloCategoria(original.categoria) ?? SEM_CATEGORIA} />
          <Leitura rotulo="Título" valor={original.titulo} />
          <Leitura rotulo="Endereço" valor={original.endereco} />
          <Leitura rotulo="Descrição" valor={original.descricao} />
          <Leitura rotulo="Localização" valor={textoLocalizacao(original.latitude, original.longitude) ?? SEM_LOCALIZACAO} />
        </Secao>
        <Text style={styles.nota}>{NOTAS_LEITURA[original.status] ?? NOTA_LEITURA_PADRAO}</Text>
      </Tela>
    );
  }

  const bloqueado = ocupado !== null || obtendoLocal || fotoOcupada;

  return (
    <Tela>
      {aviso ? <Mensagem>{aviso}</Mensagem> : null}
      <Secao>
        <Resumo denuncia={original} />
        <Andamento status={original.status} />
      </Secao>
      <Secao titulo="Foto do local">
        {fotoNova ? (
          <FotoLocal uri={fotoNova.uri} />
        ) : original.foto_url ? (
          <FotoDenuncia token={token} fotoUrl={original.foto_url} />
        ) : (
          <SemFoto />
        )}
        <View style={styles.botoesFoto}>
          <View style={styles.flex}>
            <Botao titulo="Câmera" icone="📷" variante="secundario" onPress={() => trocarFoto('camera')} desabilitado={bloqueado} />
          </View>
          <View style={styles.flex}>
            <Botao titulo="Galeria" icone="🖼️" variante="secundario" onPress={() => trocarFoto('galeria')} desabilitado={bloqueado} />
          </View>
        </View>
        {fotoOcupada ? <Text style={styles.nota}>Enviando foto...</Text> : null}
        {original.foto_url && !fotoOcupada ? (
          <Link titulo="Remover foto" onPress={confirmarRemocaoFoto} desabilitado={bloqueado} />
        ) : null}
        <Mensagem tipo="aviso">{avisoFoto}</Mensagem>
        {avisoFoto === MENSAGENS_FOTO.cameraBloqueada ? <LinkConfiguracoes /> : null}
      </Secao>
      <Secao titulo="Categoria">
        <SeletorCategoria opcoes={CATEGORIAS} valor={categoria} onChange={setCategoria} desabilitado={ocupado !== null} />
      </Secao>
      <Secao titulo="Detalhes">
        <Campo
          rotulo="Título"
          value={titulo}
          onChangeText={setTitulo}
          editable={!ocupado}
          ajuda={contador(titulo, 'titulo')}
          returnKeyType="next"
          onSubmitEditing={() => campoEndereco.current?.focus()}
          submitBehavior="submit"
        />
        <Campo
          ref={campoEndereco}
          rotulo="Endereço"
          value={endereco}
          onChangeText={setEndereco}
          editable={!ocupado}
          ajuda={contador(endereco, 'endereco')}
          autoComplete="street-address"
          returnKeyType="next"
          onSubmitEditing={() => campoDescricao.current?.focus()}
          submitBehavior="submit"
        />
        <Campo
          ref={campoDescricao}
          rotulo="Descrição"
          value={descricao}
          onChangeText={setDescricao}
          editable={!ocupado}
          ajuda={contador(descricao, 'descricao')}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          estilo={styles.descricao}
        />
      </Secao>
      <Secao titulo="Localização (opcional)">
        <Text style={styles.valor}>
          {obtendoLocal
            ? 'Obtendo localização...'
            : textoLocalizacao(localizacao?.latitude, localizacao?.longitude) ?? SEM_LOCALIZACAO}
        </Text>
        <Botao
          titulo="Usar minha localização"
          icone="📍"
          variante="secundario"
          onPress={usarLocalizacao}
          carregando={obtendoLocal}
          desabilitado={ocupado !== null}
        />
        {localizacao ? (
          <Link titulo="Remover localização" onPress={removerLocalizacao} desabilitado={ocupado !== null || obtendoLocal} />
        ) : null}
        <Mensagem tipo="aviso">{avisoLocal}</Mensagem>
        {avisoLocal === MENSAGENS_LOCALIZACAO.bloqueada ? <LinkConfiguracoes /> : null}
      </Secao>
      <Mensagem>{erro}</Mensagem>
      <Botao
        titulo="Salvar alterações"
        onPress={salvar}
        carregando={ocupado === 'salvando'}
        desabilitado={!temAlteracao || bloqueado}
      />
      <Botao
        titulo="Excluir denúncia"
        variante="perigo"
        onPress={confirmarExclusao}
        carregando={ocupado === 'excluindo'}
        desabilitado={bloqueado}
      />
    </Tela>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centro: { flex: 1, justifyContent: 'center', backgroundColor: cores.fundoTela },
  botaoVazio: { alignSelf: 'stretch', marginTop: 8 },
  descricao: { minHeight: 120 },
  botoesFoto: { flexDirection: 'row', gap: 8 },
  leitura: { gap: 4 },
  rotulo: { fontSize: tipo.rotulo, fontWeight: '600', color: cores.textoSecundario },
  // Só o rótulo "Status" é maior (pedido do usuário na Fase 8).
  rotuloStatus: { fontSize: tipo.corpo, fontWeight: '600', color: cores.texto },
  valor: { fontSize: tipo.corpo, color: cores.texto },
  nota: { fontSize: tipo.secundario, color: cores.textoSecundario, textAlign: 'center' },
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  numero: { fontSize: tipo.secundario, color: cores.textoSecundario },
  passos: { flexDirection: 'row', justifyContent: 'space-between' },
  passo: { flex: 1, alignItems: 'center', gap: 4 },
  bolinha: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: cores.bordaSuave,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.fundo,
  },
  bolinhaFeita: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  textoBolinha: { fontSize: tipo.secundario, fontWeight: '700', color: cores.textoSecundario },
  textoBolinhaFeita: { color: cores.sobrePrimaria },
  textoPasso: { fontSize: tipo.ajuda, color: cores.textoSecundario, textAlign: 'center' },
  textoPassoAtual: { color: cores.texto, fontWeight: '700' },
});
