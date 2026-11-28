// Comunicação com o Flask. O token só vai no cabeçalho Authorization:
// nunca na URL, em logs ou em mensagens de erro.
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TEMPO_LIMITE_MS = 8000;
const TEMPO_LIMITE_LOGOUT_MS = 5000;
// Envio e download de foto (Fase 10): o arquivo pode ter alguns MB numa rede móvel lenta.
const TEMPO_LIMITE_FOTO_MS = 45000;
// Mensagem para quem usa o app hospedado (pendência da apresentação: antes citava Flask e Wi-Fi).
// Para os testes em modo rede, a tela Testar conexão mostra o endereço usado.
const MENSAGEM_REDE = 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
const MENSAGEM_INESPERADO = 'Erro inesperado no app. Tente de novo.';
// Falhas do envio da foto que acontecem no próprio aparelho, antes de qualquer conexão
// (mensagens fixas de NetworkingModule.kt, no React Native). Não são falta de rede.
const FALHAS_LOCAIS_DO_ENVIO = [
  'Could not retrieve file for uri',
  'Binary FormData part needs a content-type header',
  'Body must have a valid file uri',
  'Unrecognized FormData part',
  'Missing or invalid header format for FormData part',
  'Invalid media type',
  'Received request but form data was empty',
];

export class ErroApi extends Error {
  // tipo: 'config' | 'rede' | 'tempo' | 'naoAutorizado' | 'proibido' | 'limite' | 'requisicao' | 'servidor'
  //     | 'armazenamento' | 'inesperado'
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

function baseDaApi() {
  const base = urlDaApi();
  if (!base) {
    throw new ErroApi('config', 'URL da API não configurada. Defina EXPO_PUBLIC_API_URL no arquivo mobile/.env.');
  }
  return base;
}

function erroDeTempo(tempoLimiteMs) {
  return new ErroApi('tempo', `Tempo esgotado: o servidor não respondeu em ${tempoLimiteMs / 1000} s.`);
}

// Falha de conexão de verdade (servidor desligado, aparelho sem internet, endereço inalcançável):
// - fetch do Expo (expo/fetch, o fetch global no SDK 58): FetchError, cuja mensagem sempre começa
//   com "fetch failed:" (node_modules/expo/src/winter/fetch/FetchErrors.ts);
// - fetch do React Native (se um dia EXPO_PUBLIC_USE_RN_FETCH=1): TypeError "Network request failed".
// Qualquer outro erro é defeito do app e não pode aparecer como falta de internet (F1 da Fase 10).
function ehFalhaDeConexao(erro) {
  if (!(erro instanceof Error) || typeof erro.message !== 'string') return false;
  if (erro.message.startsWith('fetch failed')) return true;
  return erro instanceof TypeError && erro.message === 'Network request failed';
}

// Resposta do servidor, comum ao fetch e aos pedidos de foto: devolve os dados (2xx) ou lança ErroApi.
function tratarResposta(status, dados, retryAfter) {
  if (status >= 200 && status < 300) return dados;

  const mensagem = dados && typeof dados.message === 'string' ? dados.message : null;
  if (status === 429) {
    const espera = parseInt(retryAfter, 10);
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

// Requisições com corpo JSON (ou sem corpo).
async function requisicao(caminho, { metodo = 'GET', corpo, token, tempoLimiteMs = TEMPO_LIMITE_MS } = {}) {
  const base = baseDaApi();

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
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      signal: controle.signal,
    });
    dados = await resposta.json().catch(() => null);
  } catch (erro) {
    // O tempo esgotado é reconhecido pelo próprio sinal: o expo/fetch pode relatar o cancelamento
    // como FetchError, e não como AbortError.
    if (controle.signal.aborted || erro?.name === 'AbortError') throw erroDeTempo(tempoLimiteMs);
    if (ehFalhaDeConexao(erro)) throw new ErroApi('rede', MENSAGEM_REDE);
    throw new ErroApi('inesperado', MENSAGEM_INESPERADO);
  } finally {
    clearTimeout(temporizador);
  }

  return tratarResposta(resposta.status, dados, resposta.headers.get('Retry-After'));
}

// Envio de arquivo (foto) por XMLHttpRequest. O fetch do Expo (expo/fetch) não aceita a parte
// { uri, name, type } do FormData do React Native (node_modules/expo/src/winter/fetch/convertFormData.ts).
// O XMLHttpRequest continua sendo o do React Native, que lê o arquivo do aparelho no código nativo.
// Sem Content-Type: o React Native monta o multipart/form-data com o boundary.
function enviarFormulario(caminho, { metodo, formulario, token, tempoLimiteMs }) {
  const base = baseDaApi();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(metodo, `${base}${caminho}`);
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = tempoLimiteMs;

    // Qualquer resposta HTTP, inclusive de erro (400, 401, 409, 413...), chega aqui.
    xhr.onload = () => {
      let dados = null;
      try {
        dados = JSON.parse(xhr.responseText);
      } catch {
        dados = null;
      }
      try {
        resolve(tratarResposta(xhr.status, dados, xhr.getResponseHeader('Retry-After')));
      } catch (erro) {
        reject(erro);
      }
    };
    xhr.ontimeout = () => reject(erroDeTempo(tempoLimiteMs));
    // Sem resposta do servidor. Com erro, o React Native põe a mensagem nativa em responseText:
    // as falhas locais conhecidas são defeito do app; todo o resto é tratado como falta de rede.
    xhr.onerror = () => {
      const detalhe = typeof xhr.responseText === 'string' ? xhr.responseText : '';
      const local = FALHAS_LOCAIS_DO_ENVIO.some((inicio) => detalhe.startsWith(inicio));
      reject(local ? new ErroApi('inesperado', MENSAGEM_INESPERADO) : new ErroApi('rede', MENSAGEM_REDE));
    };

    try {
      xhr.send(formulario);
    } catch {
      reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
    }
  });
}

// Foto já enviada (Fase 10), baixada com o token no cabeçalho. Devolve um endereço data: (base64)
// para o <Image>. Motivo: no F3, o <Image> do Expo Go pediu a foto sem o cabeçalho Authorization
// (401), mesmo com os headers no source. Assim o token nunca vai na URL e não depende do carregador
// de imagens. O FileReader do React Native converte o blob em data: no código nativo.
export function baixarFoto(token, fotoUrl) {
  const base = baseDaApi();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${base}${fotoUrl}`);
    xhr.responseType = 'blob';
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = TEMPO_LIMITE_FOTO_MS;

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        // O corpo veio como blob: a mensagem do servidor não é lida, o status basta (401, 404...).
        try {
          tratarResposta(xhr.status, null, xhr.getResponseHeader('Retry-After'));
        } catch (erro) {
          reject(erro);
        }
        return;
      }
      // Um erro lançado aqui dentro não chegaria ao reject: a promessa ficaria pendente para sempre.
      if (!xhr.response) {
        reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
        return;
      }
      const leitor = new FileReader();
      leitor.onload = () => {
        if (typeof leitor.result === 'string' && leitor.result.startsWith('data:')) resolve(leitor.result);
        else reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
      };
      leitor.onerror = () => reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
      try {
        leitor.readAsDataURL(xhr.response);
      } catch {
        reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
      }
    };
    xhr.ontimeout = () => reject(erroDeTempo(TEMPO_LIMITE_FOTO_MS));
    xhr.onerror = () => reject(new ErroApi('rede', MENSAGEM_REDE));

    try {
      xhr.send();
    } catch {
      reject(new ErroApi('inesperado', MENSAGEM_INESPERADO));
    }
  });
}

// Texto para mostrar na tela. Nunca inclui o token.
export function textoDoErro(erro) {
  if (!(erro instanceof ErroApi)) return MENSAGEM_INESPERADO;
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
  // Foto (Fase 10). foto: { uri, mimeType } vinda de utils/foto.js (expo-image-picker).
  enviarFoto: (token, id, foto) => {
    const formulario = new FormData();
    const png = foto.mimeType === 'image/png';
    formulario.append('foto', {
      uri: foto.uri,
      name: png ? 'foto.png' : 'foto.jpg',
      type: png ? 'image/png' : 'image/jpeg',
    });
    return enviarFormulario(`/denuncias/${encodeURIComponent(id)}/foto`, {
      metodo: 'PUT',
      token,
      formulario,
      tempoLimiteMs: TEMPO_LIMITE_FOTO_MS,
    });
  },
  baixarFoto,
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
