// Comunicação com o Flask. O token só vai no cabeçalho Authorization:
// nunca na URL, em logs ou em mensagens de erro.
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TEMPO_LIMITE_MS = 8000;
const TEMPO_LIMITE_LOGOUT_MS = 5000;
// Envio de foto (Fase 10): o arquivo pode ter alguns MB numa rede móvel lenta.
const TEMPO_LIMITE_FOTO_MS = 45000;

export class ErroApi extends Error {
  // tipo: 'config' | 'rede' | 'tempo' | 'naoAutorizado' | 'proibido' | 'limite' | 'requisicao' | 'servidor' | 'armazenamento'
  constructor(tipo, mensagem, { status = null, esperaSegundos = null } = {}) {
    super(mensagem);
    this.name = 'ErroApi';
    this.tipo = tipo;
    this.status = status;
    this.esperaSegundos = esperaSegundos;
  }
}

export function urlDaApi() {
  return API_URL ? API_URL.replace(/\/+$/, '') : null;
}

// formulario: FormData (foto). O Content-Type com o boundary é montado pelo próprio fetch.
async function requisicao(caminho, { metodo = 'GET', corpo, formulario, token, tempoLimiteMs = TEMPO_LIMITE_MS } = {}) {
  const base = urlDaApi();
  if (!base) {
    throw new ErroApi('config', 'URL da API não configurada. Defina EXPO_PUBLIC_API_URL no arquivo mobile/.env.');
  }

  const cabecalhos = { Accept: 'application/json' };
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), tempoLimiteMs);
  let resposta;
  let dados;
  try {
    resposta = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: formulario ?? (corpo !== undefined ? JSON.stringify(corpo) : undefined),
      signal: controle.signal,
    });
    dados = await resposta.json().catch(() => null);
  } catch (erro) {
    if (erro.name === 'AbortError') {
      throw new ErroApi('tempo', `Tempo esgotado: o servidor não respondeu em ${tempoLimiteMs / 1000} s.`);
    }
    // No React Native, falha de rede chega como TypeError ("Network request failed").
    // Mensagem para quem usa o app hospedado (pendência da apresentação: antes citava Flask e Wi-Fi).
    // Para os testes em modo rede, a tela Testar conexão mostra o endereço usado.
    throw new ErroApi('rede', 'Sem conexão com o servidor. Confira sua internet e tente de novo.');
  } finally {
    clearTimeout(temporizador);
  }

  if (resposta.ok) return dados;

  const mensagem = dados && typeof dados.message === 'string' ? dados.message : null;
  const status = resposta.status;
  if (status === 429) {
    const espera = parseInt(resposta.headers.get('Retry-After'), 10);
    throw new ErroApi('limite', mensagem ?? 'Muitas tentativas. Aguarde um pouco e tente novamente.', {
      status,
      esperaSegundos: Number.isFinite(espera) ? espera : null,
    });
  }
  if (status === 403) {
    throw new ErroApi('proibido', mensagem ?? 'Acesso negado.', { status });
  }
  if (status === 401) {
    throw new ErroApi('naoAutorizado', mensagem ?? 'Autenticação necessária.', { status });
  }
  if (status >= 500) {
    throw new ErroApi('servidor', 'Erro no servidor. Tente de novo em instantes.', { status });
  }
  throw new ErroApi('requisicao', mensagem ?? `Resposta inesperada do servidor: HTTP ${status}.`, { status });
}

// Fonte para o <Image> da foto: o token vai no cabeçalho, nunca na URL.
export function fonteDaFoto(token, fotoUrl) {
  const base = urlDaApi();
  if (!base || !fotoUrl) return null;
  return { uri: `${base}${fotoUrl}`, headers: { Authorization: `Bearer ${token}` } };
}

// Texto para mostrar na tela. Nunca inclui o token.
export function textoDoErro(erro) {
  if (!(erro instanceof ErroApi)) return 'Erro inesperado no app. Tente de novo.';
  if (erro.tipo === 'limite' && erro.esperaSegundos) {
    return `${erro.message} Tente de novo em ${erro.esperaSegundos} s.`;
  }
  return erro.message;
}

export const api = {
  cadastrar: (username, password) =>
    requisicao('/auth/register', { metodo: 'POST', corpo: { username, password } }),
  emitirToken: (username, password) =>
    requisicao('/auth/token', { metodo: 'POST', corpo: { username, password } }),
  revogarToken: (token) =>
    requisicao('/auth/token/revoke', { metodo: 'POST', token, tempoLimiteMs: TEMPO_LIMITE_LOGOUT_MS }),
  eu: (token) => requisicao('/auth/me', { token }),
  listarDenuncias: (token) => requisicao('/denuncias/', { token }),
  criarDenuncia: (token, dados) => requisicao('/denuncias/', { metodo: 'POST', token, corpo: dados }),
  detalharDenuncia: (token, id) => requisicao(`/denuncias/${encodeURIComponent(id)}`, { token }),
  editarDenuncia: (token, id, campos) =>
    requisicao(`/denuncias/${encodeURIComponent(id)}`, { metodo: 'PATCH', token, corpo: campos }),
  excluirDenuncia: (token, id) => requisicao(`/denuncias/${encodeURIComponent(id)}`, { metodo: 'DELETE', token }),
  // Foto (Fase 10). foto: { uri, mimeType, fileName } vinda do expo-image-picker.
  enviarFoto: (token, id, foto) => {
    const formulario = new FormData();
    const png = foto.mimeType === 'image/png';
    formulario.append('foto', {
      uri: foto.uri,
      name: png ? 'foto.png' : 'foto.jpg',
      type: png ? 'image/png' : 'image/jpeg',
    });
    return requisicao(`/denuncias/${encodeURIComponent(id)}/foto`, {
      metodo: 'PUT',
      token,
      formulario,
      tempoLimiteMs: TEMPO_LIMITE_FOTO_MS,
    });
  },
  removerFoto: (token, id) => requisicao(`/denuncias/${encodeURIComponent(id)}/foto`, { metodo: 'DELETE', token }),
  // Painel do administrador (Fase 10). O servidor responde 403 para quem não é admin.
  adminListar: (token, status) =>
    requisicao(status ? `/admin/denuncias?status=${encodeURIComponent(status)}` : '/admin/denuncias', { token }),
  adminDetalhar: (token, id) => requisicao(`/admin/denuncias/${encodeURIComponent(id)}`, { token }),
  adminMudarStatus: (token, id, status) =>
    requisicao(`/admin/denuncias/${encodeURIComponent(id)}/status`, { metodo: 'PATCH', token, corpo: { status } }),
  verificarConexao: async () => {
    const inicio = Date.now();
    const dados = await requisicao('/auth/check');
    return { dados, ms: Date.now() - inicio };
  },
};
