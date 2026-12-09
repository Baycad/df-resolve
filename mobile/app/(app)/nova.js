import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FotoLocal, SemFoto } from '../../components/Foto';
import {
  Botao,
  Campo,
  cores,
  Link,
  LinkConfiguracoes,
  Mensagem,
  Secao,
  SeletorCategoria,
  Tela,
  tipo,
} from '../../components/ui';
import { useSessao } from '../../contexts/sessao';
import { api, ErroApi, textoDoErro } from '../../services/api';
import { escolherFoto, MENSAGENS_FOTO } from '../../utils/foto';
import { MENSAGENS_LOCALIZACAO, obterLocalizacao } from '../../utils/localizacao';
import {
  CAMPOS_DENUNCIA,
  CATEGORIAS,
  tamanho,
  textoLocalizacao,
  validarDenuncia,
  validarLocalizacao,
} from '../../utils/validacao';

function contador(valor, campo) {
  return `${tamanho(valor.trim())}/${CAMPOS_DENUNCIA[campo].limite}`;
}

export default function NovaDenuncia() {
  const router = useRouter();
  const { token, sessaoExpirada } = useSessao();
  const [categoria, setCategoria] = useState(null); // obrigatória no app (D3); null até a pessoa escolher
  const [titulo, setTitulo] = useState('');
  const [endereco, setEndereco] = useState('');
  const [descricao, setDescricao] = useState('');
  // Localização opcional (D7): null ou { latitude, longitude } com 5 casas. Só muda com um toque.
  const [localizacao, setLocalizacao] = useState(null);
  const [obtendoLocal, setObtendoLocal] = useState(false);
  const [avisoLocal, setAvisoLocal] = useState('');
  // Foto opcional (Fase 10): null ou { uri, mimeType }. Vai depois da denúncia, com o id que o servidor devolve.
  const [foto, setFoto] = useState(null);
  const [avisoFoto, setAvisoFoto] = useState('');
  const [enviando, setEnviando] = useState(false); // desativa o botão e os campos
  const [etapa, setEtapa] = useState(''); // texto do botão durante o envio da foto
  const [erro, setErro] = useState('');
  // Trava síncrona: dois toques no mesmo instante passariam pela checagem do estado
  // antes da nova renderização. O ref muda na hora.
  const travado = useRef(false);
  const obtendo = useRef(false); // a mesma ideia, para o "Usar minha localização"
  const campoEndereco = useRef(null);
  const campoDescricao = useRef(null);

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

  async function pegarFoto(origem) {
    setAvisoFoto('');
    const resultado = await escolherFoto(origem); // nunca lança erro
    if (resultado.aviso) setAvisoFoto(resultado.aviso);
    else if (resultado.foto) setFoto(resultado.foto);
  }

  async function enviar() {
    if (travado.current) return;
    travado.current = true;
    const problema = validarDenuncia({ categoria, titulo, endereco, descricao }) ?? validarLocalizacao(localizacao);
    if (problema) {
      setErro(problema);
      travado.current = false;
      return;
    }
    setErro('');
    setEnviando(true);
    let criada;
    try {
      criada = await api.criarDenuncia(token, {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        endereco: endereco.trim(),
        categoria,
        // No POST, a localização só vai se houver; sempre o par, nunca só um dos dois.
        ...(localizacao ? { latitude: localizacao.latitude, longitude: localizacao.longitude } : {}),
      });
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) {
        await sessaoExpirada(); // o guard leva para o login
        return;
      }
      // Os dados digitados continuam nos campos para tentar de novo.
      setErro(textoDoErro(e));
      setEnviando(false);
      travado.current = false;
      return;
    }
    // A denúncia já existe. A partir daqui, nenhum erro pode levar a um novo POST (duplicata).
    const id = criada?.denuncia?.id;
    if (foto) {
      if (id == null) {
        // Servidor sem a Fase 10: a denúncia foi gravada, mas não dá para anexar a foto.
        Alert.alert('Denúncia registrada', 'O servidor ainda não aceita fotos. A denúncia foi registrada sem ela.');
        router.back();
        return;
      }
      setEtapa('Enviando foto...');
      try {
        await api.enviarFoto(token, id, foto);
      } catch (e) {
        if (e instanceof ErroApi && e.status === 401) {
          await sessaoExpirada();
          return;
        }
        Alert.alert(
          'Denúncia registrada sem a foto',
          `${textoDoErro(e)} Abra a denúncia para tentar enviar a foto de novo.`,
        );
        router.replace({ pathname: '/denuncia/[id]', params: { id: String(id) } });
        return;
      }
    }
    // Sucesso: a trava continua fechada até a tela sair. A lista recarrega ao ganhar o foco.
    router.back();
  }

  const ocupado = enviando || obtendoLocal;

  return (
    <Tela>
      <Secao titulo="O que aconteceu?">
        <SeletorCategoria opcoes={CATEGORIAS} valor={categoria} onChange={setCategoria} desabilitado={enviando} />
      </Secao>
      <Secao titulo="Detalhes">
        <Campo
          rotulo="Título"
          placeholder="Ex.: Buraco grande na pista"
          value={titulo}
          onChangeText={setTitulo}
          editable={!enviando}
          ajuda={contador(titulo, 'titulo')}
          returnKeyType="next"
          onSubmitEditing={() => campoEndereco.current?.focus()}
          submitBehavior="submit"
        />
        <Campo
          ref={campoEndereco}
          rotulo="Endereço"
          placeholder="Ex.: QNM 34, Ceilândia"
          value={endereco}
          onChangeText={setEndereco}
          editable={!enviando}
          ajuda={contador(endereco, 'endereco')}
          autoComplete="street-address"
          returnKeyType="next"
          onSubmitEditing={() => campoDescricao.current?.focus()}
          submitBehavior="submit"
        />
        <Campo
          ref={campoDescricao}
          rotulo="Descrição"
          placeholder="Conte o que está acontecendo e há quanto tempo"
          value={descricao}
          onChangeText={setDescricao}
          editable={!enviando}
          ajuda={contador(descricao, 'descricao')}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          estilo={styles.descricao}
        />
      </Secao>
      <Secao titulo="Foto do local (opcional)">
        {foto ? <FotoLocal uri={foto.uri} /> : <SemFoto />}
        <View style={styles.botoesFoto}>
          <View style={styles.flex}>
            <Botao titulo="Câmera" icone="📷" variante="secundario" onPress={() => pegarFoto('camera')} desabilitado={ocupado} />
          </View>
          <View style={styles.flex}>
            <Botao titulo="Galeria" icone="🖼️" variante="secundario" onPress={() => pegarFoto('galeria')} desabilitado={ocupado} />
          </View>
        </View>
        {foto ? <Link titulo="Remover foto" onPress={() => setFoto(null)} desabilitado={ocupado} /> : null}
        <Mensagem tipo="aviso">{avisoFoto}</Mensagem>
        {avisoFoto === MENSAGENS_FOTO.cameraBloqueada ? <LinkConfiguracoes /> : null}
      </Secao>
      <Secao titulo="Localização (opcional)">
        <Text style={styles.valor}>
          {obtendoLocal
            ? 'Obtendo localização...'
            : textoLocalizacao(localizacao?.latitude, localizacao?.longitude) ?? 'Sem localização'}
        </Text>
        <Botao titulo="Usar minha localização" icone="📍" variante="secundario" onPress={usarLocalizacao} desabilitado={ocupado} carregando={obtendoLocal} />
        {localizacao ? (
          <Link titulo="Remover localização" onPress={removerLocalizacao} desabilitado={ocupado} />
        ) : null}
        <Mensagem tipo="aviso">{avisoLocal}</Mensagem>
        {avisoLocal === MENSAGENS_LOCALIZACAO.bloqueada ? <LinkConfiguracoes /> : null}
      </Secao>
      <Mensagem>{erro}</Mensagem>
      {etapa ? <Text style={styles.etapa}>{etapa}</Text> : null}
      <Botao titulo="Registrar denúncia" onPress={enviar} carregando={enviando} desabilitado={obtendoLocal} />
    </Tela>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  descricao: { minHeight: 120 },
  botoesFoto: { flexDirection: 'row', gap: 8 },
  valor: { fontSize: tipo.corpo, color: cores.texto },
  etapa: { fontSize: tipo.secundario, color: cores.textoSecundario, textAlign: 'center' },
});
