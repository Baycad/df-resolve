import { useId, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CORES_STATUS } from '../utils/validacao';

// Paleta B (verde floresta), modo claro. Cada cor tem um papel; as telas usam o papel, nunca o hex.
// Fase 10: fundo de tela levemente esverdeado e superfícies brancas (cartões), para dar profundidade.
// Contraste conferido por script (WCAG) sobre o branco, salvo indicação.
export const cores = {
  // Superfícies
  fundo: '#FFFFFF', // cartões, campos e cabeçalho de seções
  fundoTela: '#F3F6F4', // atrás dos cartões
  superficiePressionada: '#EEF2EF',
  // Texto
  texto: '#1F2937', // 14,7:1 (13,5:1 sobre fundoTela)
  textoSecundario: '#4B5563', // 7,6:1 (7,0:1 sobre fundoTela)
  // Ação e seleção
  primaria: '#1B6B3A', // 6,5:1 (6,0:1 sobre fundoTela; 5,6:1 sobre primariaClara)
  primariaEscura: '#134D2A', // fundo do topo do login e da faixa do Painel; branco sobre ela 9,9:1
  primariaClara: '#E3F1E8', // fundo do ícone de categoria e dos chips de filtro marcados
  sobrePrimaria: '#FFFFFF', // 6,5:1 sobre a primaria
  sobrePrimariaSuave: '#D5EADC', // texto secundário sobre a primariaEscura: 7,8:1
  // Contornos
  borda: '#6B7280', // campos e chips: 4,8:1 (mínimo 3:1)
  bordaSuave: '#DDE3DF', // contorno decorativo dos cartões e divisórias (sem função: não precisa de 3:1)
  // Estado desativado
  desabilitado: '#9aa0a6',
  // Mensagens
  erroFundo: '#fdecea',
  erroTexto: '#8c1d18', // 8,0:1 sobre erroFundo; 9,1:1 sobre o branco (botão Excluir)
  avisoFundo: '#fff4e5',
  avisoTexto: '#7a4b00', // 6,8:1 sobre avisoFundo
  sucessoFundo: '#E6F4EA', // texto sobre ela 12,9:1; primariaEscura sobre ela 8,7:1
};

// Escala de tipo única, na fonte do sistema. Em React Native o fontSize acompanha o tamanho de fonte
// do Android (como sp). Os pesos continuam os de cada estilo.
export const tipo = {
  ajuda: 12,
  secundario: 14,
  rotulo: 14,
  corpo: 16,
  secao: 20,
  tituloTela: 24,
  destaque: 32,
};

// Sombra discreta dos cartões (Android: elevation; iOS: shadow*).
export const sombra = {
  elevation: 2,
  shadowColor: '#0F2E1B',
  shadowOpacity: 0.08,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
};

// Tela com rolagem que não fica escondida pelo teclado.
// No Android de borda a borda, a tela é desenhada atrás da barra de navegação. Por isso o padding de baixo
// soma insets.bottom: com a tela rolada até o fim, o último botão fica acima da barra (L1).
// O KeyboardAvoidingView usa a altura do cabeçalho como deslocamento (L2).
// Toda tela que usa a Tela está num Stack; fora disso, useHeaderHeight lança erro.
// centralizar: conteúdo no meio da tela (login, cadastro). semPadding: a tela cuida das margens.
export function Tela({ children, centralizar = false, semPadding = false }) {
  const insets = useSafeAreaInsets();
  const alturaCabecalho = useHeaderHeight();
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={alturaCabecalho}>
      <ScrollView
        contentContainerStyle={[
          styles.tela,
          centralizar && styles.telaCentralizada,
          semPadding ? { paddingBottom: insets.bottom } : { paddingBottom: 24 + insets.bottom },
          semPadding && styles.semPadding,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Bloco branco com título opcional: agrupa campos relacionados.
export function Secao({ titulo, children, estilo }) {
  return (
    <View style={[styles.secao, estilo]}>
      {titulo ? (
        <Text style={styles.tituloSecao} accessibilityRole="header">
          {titulo}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

// React 19: "ref" chega como prop comum.
// "ajuda" mostra um texto curto abaixo do campo; "estilo" complementa o estilo da entrada.
// O rótulo visível fica ligado ao campo (accessibilityLabelledBy, que o React Native só aplica no Android).
export function Campo({ rotulo, ref, ajuda, estilo, ...props }) {
  const idRotulo = useId();
  return (
    <View style={styles.campo}>
      <Text nativeID={idRotulo} style={styles.rotulo}>
        {rotulo}
      </Text>
      <TextInput
        ref={ref}
        style={[styles.entrada, props.editable === false && styles.entradaInativa, estilo]}
        placeholderTextColor={cores.textoSecundario}
        accessibilityLabelledBy={idRotulo}
        {...props}
      />
      {ajuda ? <Text style={styles.ajuda}>{ajuda}</Text> : null}
    </View>
  );
}

// Campo de senha com botão Mostrar/Ocultar dentro da moldura (V8). A senha começa sempre oculta.
// Todas as outras props vão para o TextInput, como no Campo; o secureTextEntry é controlado aqui.
// Sem corretor nem maiúscula automática, para que a senha visível não seja alterada pelo teclado.
export function CampoSenha({ rotulo, ref, ...props }) {
  const idRotulo = useId();
  const [visivel, setVisivel] = useState(false);
  const inativo = props.editable === false;
  return (
    <View style={styles.campo}>
      <Text nativeID={idRotulo} style={styles.rotulo}>
        {rotulo}
      </Text>
      <View style={[styles.molduraSenha, inativo && styles.entradaInativa]}>
        <TextInput
          ref={ref}
          style={styles.entradaSenha}
          placeholderTextColor={cores.textoSecundario}
          accessibilityLabelledBy={idRotulo}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
          secureTextEntry={!visivel}
        />
        <Pressable
          onPress={() => setVisivel((v) => !v)}
          disabled={inativo}
          accessibilityRole="button"
          accessibilityLabel={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          accessibilityState={{ disabled: inativo }}
          style={({ pressed }) => [styles.botaoSenha, pressed && !inativo && styles.botaoPressionado]}
        >
          <Text style={[styles.textoBotaoSenha, inativo && styles.linkInativo]}>{visivel ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Escolha de uma opção entre botões ("chips"), sem dependência externa.
// opcoes: [{ chave, rotulo, icone? }]. valor null ou fora da lista: nenhum chip marcado.
// Não existe "desmarcar": tocar no chip marcado mantém a escolha.
export function SeletorCategoria({ rotulo, opcoes, valor, onChange, desabilitado = false }) {
  return (
    <View style={styles.campo}>
      {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
        {opcoes.map((opcao) => {
          const marcado = valor === opcao.chave;
          return (
            <Pressable
              key={opcao.chave}
              onPress={() => onChange(opcao.chave)}
              disabled={desabilitado}
              accessibilityRole="radio"
              accessibilityLabel={opcao.rotulo}
              accessibilityState={{ checked: marcado, disabled: desabilitado }}
              android_ripple={{ color: cores.primariaClara, borderless: false }}
              style={({ pressed }) => [
                styles.chip,
                marcado && styles.chipMarcado,
                desabilitado && styles.chipInativo,
                pressed && !desabilitado && styles.botaoPressionado,
              ]}
            >
              {opcao.icone ? (
                <Text style={styles.iconeChip} importantForAccessibility="no">
                  {opcao.icone}
                </Text>
              ) : null}
              <Text style={[styles.textoChip, marcado && styles.textoChipMarcado]}>{opcao.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Filtro em linhas (V1): quebra quando não cabe, sem rolagem lateral. Sem deslize de lado, o dedo
// não começa o gesto sobre o primeiro cartão. opcoes: [{ chave, rotulo, total? }]; chave null = "Todas".
export function Filtro({ opcoes, valor, onChange }) {
  return (
    <View style={styles.filtro} accessibilityRole="tablist">
      {opcoes.map((opcao) => {
        const marcado = valor === opcao.chave;
        const rotulo = opcao.total != null ? `${opcao.rotulo} (${opcao.total})` : opcao.rotulo;
        return (
          <Pressable
            key={String(opcao.chave)}
            onPress={() => onChange(opcao.chave)}
            accessibilityRole="tab"
            accessibilityState={{ selected: marcado }}
            style={({ pressed }) => [
              styles.chipFiltro,
              marcado && styles.chipFiltroMarcado,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text style={[styles.textoFiltro, marcado && styles.textoFiltroMarcado]}>{rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// variante: 'principal' (verde), 'secundario' (contorno verde) ou 'perigo' (contorno vermelho, ações
// destrutivas: tem menos peso visual que o Salvar, pendência da Fase 8).
export function Botao({ titulo, onPress, carregando = false, desabilitado = false, variante = 'principal', icone }) {
  const inativo = carregando || desabilitado;
  const contorno = variante === 'secundario' || variante === 'perigo';
  const corTexto = contorno
    ? inativo
      ? cores.desabilitado
      : variante === 'perigo'
        ? cores.erroTexto
        : cores.primaria
    : cores.sobrePrimaria;
  return (
    <Pressable
      onPress={onPress}
      disabled={inativo}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: inativo, busy: carregando }}
      android_ripple={{ color: contorno ? cores.primariaClara : cores.primariaEscura }}
      style={({ pressed }) => [
        styles.botao,
        contorno && styles.botaoContorno,
        variante === 'perigo' && styles.botaoPerigo,
        inativo && (contorno ? styles.botaoContornoInativo : styles.botaoInativo),
        pressed && !inativo && styles.botaoPressionado,
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={contorno ? cores.primaria : cores.sobrePrimaria} />
      ) : (
        <View style={styles.conteudoBotao}>
          {icone ? (
            <Text style={styles.iconeBotao} importantForAccessibility="no">
              {icone}
            </Text>
          ) : null}
          <Text style={[styles.textoBotao, { color: corTexto }]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Alvo de toque de 48 dp de altura (mínimo do Android) pela própria área do Pressable, sem hitSlop.
// dica (opcional): accessibilityHint, lido pelo leitor de tela depois do título.
export function Link({ titulo, onPress, desabilitado = false, dica }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      accessibilityRole="link"
      accessibilityHint={dica}
      accessibilityState={{ disabled: desabilitado }}
      style={({ pressed }) => [styles.alvoLink, pressed && !desabilitado && styles.botaoPressionado]}
    >
      <Text style={[styles.link, desabilitado && styles.linkInativo]}>{titulo}</Text>
    </Pressable>
  );
}

// Atalho para as permissões do app nas configurações do Android (V6 + E4). Aparece só junto do aviso de
// permissão bloqueada (o Android não pergunta mais). No Expo Go, abre a página do próprio Expo Go.
// Se o Android recusar abrir, o toque não faz nada.
export function LinkConfiguracoes({ desabilitado = false }) {
  return (
    <Link
      titulo="Abrir configurações"
      dica="Abre as permissões do app nas configurações do Android"
      onPress={() => Linking.openSettings().catch(() => {})}
      desabilitado={desabilitado}
    />
  );
}

export function Mensagem({ tipo: tipoMensagem = 'erro', children }) {
  if (!children) return null;
  const aviso = tipoMensagem === 'aviso';
  const sucesso = tipoMensagem === 'sucesso';
  return (
    <View
      style={[styles.mensagem, aviso ? styles.avisoFundo : sucesso ? styles.sucessoFundo : styles.erroFundo]}
      accessibilityLiveRegion="polite"
    >
      <Text style={aviso ? styles.avisoTexto : sucesso ? styles.sucessoTexto : styles.erroTexto}>{children}</Text>
    </View>
  );
}

// Selo do status da denúncia. O texto do status aparece sempre; a cor só reforça (nunca só cor).
// Um status sem par de cores definido usa o par neutro.
const STATUS_NEUTRO = { fundo: cores.superficiePressionada, texto: cores.texto };

export function SeloStatus({ status }) {
  const par = CORES_STATUS[status] ?? STATUS_NEUTRO;
  return (
    <View style={[styles.selo, { backgroundColor: par.fundo }]}>
      <View style={[styles.pontoSelo, { backgroundColor: par.texto }]} />
      <Text style={[styles.textoSelo, { color: par.texto }]}>{status}</Text>
    </View>
  );
}

// Ícone da categoria num círculo verde-claro. Decorativo: o rótulo da categoria aparece ao lado.
export function IconeCategoria({ icone, tamanho = 44 }) {
  return (
    <View
      style={[styles.iconeCategoria, { width: tamanho, height: tamanho, borderRadius: tamanho / 2 }]}
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ fontSize: tamanho * 0.5 }}>{icone}</Text>
    </View>
  );
}

// Lista vazia ou sem resultado no filtro.
export function EstadoVazio({ icone, titulo, texto, children }) {
  return (
    <View style={styles.vazio}>
      <View style={styles.vazioIcone}>
        <Text style={styles.vazioEmoji} importantForAccessibility="no">
          {icone}
        </Text>
      </View>
      <Text style={styles.vazioTitulo}>{titulo}</Text>
      {texto ? <Text style={styles.vazioTexto}>{texto}</Text> : null}
      {children}
    </View>
  );
}

// Carregamento de tela inteira.
export function Carregando({ texto }) {
  return (
    <View style={styles.centro}>
      <ActivityIndicator size="large" color={cores.primaria} />
      {texto ? <Text style={styles.suave}>{texto}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: cores.fundoTela },
  tela: { flexGrow: 1, padding: 16, gap: 16 },
  telaCentralizada: { justifyContent: 'center', padding: 24 },
  semPadding: { padding: 0, gap: 0 },
  secao: {
    backgroundColor: cores.fundo,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  tituloSecao: { fontSize: tipo.corpo, fontWeight: '700', color: cores.texto },
  campo: { gap: 6 },
  rotulo: { fontSize: tipo.rotulo, fontWeight: '600', color: cores.texto },
  ajuda: { fontSize: tipo.ajuda, color: cores.textoSecundario, textAlign: 'right' },
  entrada: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: tipo.corpo,
    color: cores.texto,
    backgroundColor: cores.fundo,
  },
  entradaInativa: { backgroundColor: cores.superficiePressionada },
  // Campo de senha: a moldura tem a borda do campo comum; a entrada e o botão ficam dentro dela.
  molduraSenha: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    backgroundColor: cores.fundo,
  },
  entradaSenha: {
    flex: 1,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 12,
    fontSize: tipo.corpo,
    color: cores.texto,
  },
  // Alvo de toque de 48 dp (mínimo do Android) pela própria área do Pressable, sem hitSlop.
  botaoSenha: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14 },
  textoBotaoSenha: { color: cores.primaria, fontSize: tipo.secundario, fontWeight: '600' },
  // Alvo de toque de 48 dp de altura em cada chip (mínimo do Android); raio de metade da altura.
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.fundo,
    overflow: 'hidden',
  },
  chipMarcado: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  chipInativo: { opacity: 0.6 },
  iconeChip: { fontSize: tipo.corpo },
  textoChip: { fontSize: tipo.corpo, color: cores.texto },
  textoChipMarcado: { color: cores.sobrePrimaria, fontWeight: '600' },
  // Filtros (V1 + E1): em linhas, alvo de 48 dp e borda com contraste (4,8:1), como os chips de categoria.
  filtro: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  chipFiltro: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.fundo,
  },
  chipFiltroMarcado: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  textoFiltro: { fontSize: tipo.secundario, fontWeight: '600', color: cores.texto },
  textoFiltroMarcado: { color: cores.sobrePrimaria },
  botao: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  botaoContorno: { backgroundColor: cores.fundo, borderWidth: 1.5, borderColor: cores.primaria },
  botaoPerigo: { borderColor: cores.erroTexto },
  botaoInativo: { backgroundColor: cores.desabilitado },
  botaoContornoInativo: { borderColor: cores.desabilitado },
  botaoPressionado: { opacity: 0.85 },
  conteudoBotao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconeBotao: { fontSize: tipo.corpo },
  textoBotao: { fontSize: tipo.corpo, fontWeight: '700' },
  alvoLink: { minHeight: 48, justifyContent: 'center' },
  link: { color: cores.primaria, fontSize: tipo.corpo, fontWeight: '600', textAlign: 'center' },
  linkInativo: { color: cores.desabilitado },
  mensagem: { padding: 12, borderRadius: 12 },
  erroFundo: { backgroundColor: cores.erroFundo },
  erroTexto: { color: cores.erroTexto, fontSize: tipo.corpo },
  avisoFundo: { backgroundColor: cores.avisoFundo },
  avisoTexto: { color: cores.avisoTexto, fontSize: tipo.corpo },
  sucessoFundo: { backgroundColor: cores.sucessoFundo },
  sucessoTexto: { color: cores.primariaEscura, fontSize: tipo.corpo },
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pontoSelo: { width: 8, height: 8, borderRadius: 4 },
  textoSelo: { fontSize: tipo.secundario, fontWeight: '600' },
  iconeCategoria: { backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  vazio: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  vazioIcone: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  vazioEmoji: { fontSize: 40 },
  vazioTitulo: { fontSize: tipo.secao, fontWeight: '700', color: cores.texto, textAlign: 'center' },
  vazioTexto: { fontSize: tipo.corpo, color: cores.textoSecundario, textAlign: 'center' },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: cores.fundoTela },
  suave: { color: cores.textoSecundario, textAlign: 'center' },
});
