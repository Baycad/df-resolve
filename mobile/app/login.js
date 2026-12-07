import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Botao, Campo, cores, Link, Mensagem, Secao, Tela, tipo } from '../components/ui';
import { useSessao } from '../contexts/sessao';
import { ErroApi, textoDoErro } from '../services/api';
import { validarLogin } from '../utils/validacao';

export default function Login() {
  const router = useRouter();
  const { entrar, aviso, limparAviso } = useSessao();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const campoSenha = useRef(null);
  const insets = useSafeAreaInsets(); // a tela de login não tem cabeçalho: o topo verde vai até a barra de status

  async function enviar() {
    if (enviando) return;
    const problema = validarLogin(usuario, senha);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro('');
    limparAviso();
    setEnviando(true);
    try {
      await entrar(usuario.trim(), senha);
      router.replace('/');
    } catch (e) {
      setErro(e instanceof ErroApi && e.status === 401 ? 'Usuário ou senha incorretos.' : textoDoErro(e));
      setEnviando(false);
    }
  }

  return (
    <Tela semPadding>
      <View style={[styles.topo, { paddingTop: 32 + insets.top }]}>
        <View style={styles.logo}>
          <Text style={styles.logoTexto} importantForAccessibility="no">
            DF
          </Text>
        </View>
        <Text style={styles.titulo} accessibilityRole="header">
          DF Resolve
        </Text>
        <Text style={styles.slogan}>Viu um problema na sua cidade? Registre e acompanhe a solução.</Text>
      </View>
      <View style={styles.corpo}>
        <Secao titulo="Entrar na sua conta">
          <Mensagem tipo="aviso">{aviso}</Mensagem>
          <Campo
            rotulo="Usuário"
            value={usuario}
            onChangeText={setUsuario}
            editable={!enviando}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => campoSenha.current?.focus()}
            submitBehavior="submit"
          />
          <Campo
            ref={campoSenha}
            rotulo="Senha"
            value={senha}
            onChangeText={setSenha}
            editable={!enviando}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={enviar}
          />
          <Mensagem>{erro}</Mensagem>
          <Botao titulo="Entrar" onPress={enviar} carregando={enviando} />
        </Secao>
        <Botao
          titulo="Criar uma conta"
          variante="secundario"
          onPress={() => router.push('/cadastro')}
          desabilitado={enviando}
        />
        <Link titulo="Testar conexão" onPress={() => router.push('/diagnostico')} desabilitado={enviando} />
      </View>
    </Tela>
  );
}

const styles = StyleSheet.create({
  topo: {
    backgroundColor: cores.primaria,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 56,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 8,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoTexto: { fontSize: 28, fontWeight: '800', color: cores.primaria },
  titulo: { fontSize: tipo.destaque, fontWeight: '800', color: cores.sobrePrimaria },
  slogan: { fontSize: tipo.corpo, color: cores.sobrePrimaria, textAlign: 'center' },
  // O cartão do formulário sobe sobre o fim do topo verde.
  corpo: { paddingHorizontal: 16, marginTop: -32, gap: 12 },
});
