# DF Resolve 2.0: guia para o Claude Code

Sistema de registro e acompanhamento de denúncias urbanas do Distrito Federal.
Backend Python/Flask existente; nova etapa: app mobile com React Native + Expo.
Repositório público: https://github.com/Baycad/df-resolve (branch `main`).

## Regras de trabalho (obrigatórias)

- Antes de alterar qualquer coisa: explique o plano, liste os arquivos que vai criar, editar ou remover e aguarde autorização.
- Nunca apague, sobrescreva ou recrie bancos `.db`, configurações ou histórico Git.
- Nunca faça commit ou push sem pedido explícito.
- Nunca use `git reset --hard`, `git clean`, force push ou `git checkout 9f2627a` (esse commit antigo contém bancos e sobrescreveria os `.db` locais).
- Não instale nem atualize dependências sem autorização.
- Não reescreva o backend; evolua de forma incremental.
- Preserve o frontend web antigo (`frontend/`).
- Não invente estado do projeto: verifique no código. Diferencie IMPLEMENTADO, PARCIAL, PLANEJADO, NÃO VERIFICADO e PROPOSTA.
- Nunca diga que testou algo sem ter executado o teste.
- Não coloque segredos, senhas, tokens ou dados pessoais em código, logs ou exemplos.

## Estilo das respostas

- Português brasileiro, didático e direto.
- Não usar travessão longo. Usar pontuação simples.
- Ao entregar código: caminho exato do arquivo, arquivo completo quando for mais seguro, e como testar.
- Dividir o trabalho em etapas pequenas: objetivo, plano, alterações, testes, pendências.

## Ambiente

- Windows 10. Terminal padrão: PowerShell no VS Code.
- Pasta do projeto: `X:\programação\DF-RESOLVE-BACKEND`
- Usar SEMPRE o venv: `.\venv\Scripts\python.exe` (Python 3.13.5). O Python global é 3.14 e não deve ser usado.
- Iniciar o servidor (a partir da raiz): `.\venv\Scripts\python.exe -m df_resolve.app`
- O usuário roda o servidor no próprio terminal. Para testes de API, usar `curl.exe` (não `curl`).
- No PowerShell, JSON com aspas deve ir por arquivo temporário em `$env:TEMP` com `--data-binary "@arquivo"`.
- Backups dos bancos: `X:\programação\DF-RESOLVE-BACKUPS\<pasta-nova>`. Nunca sobrescrever um backup existente.
- O backup é feito pelo usuário num PowerShell comum, com o bloco inteiro dentro de `& { $ErrorActionPreference = "Stop"; ... }`, para parar no primeiro erro, e conferência do SHA256 das cópias. A conta do usuário tem controle total na pasta de backups (`icacls`); o PowerShell comum funcionou em 2026-11-28. Antes, a regra exigia o PowerShell de administrador.
- Scripts Python que precisem de aspas vão em arquivo `.py` no scratchpad, executados com `.\venv\Scripts\python.exe -I`. Nunca `python -c` no PowerShell, que desmonta as aspas.
- Funções auxiliares no PowerShell não podem ter nome igual a um apelido embutido (por exemplo, `R` é apelido de `Invoke-History`).
- Durante uma bateria de testes, o usuário não usa o site em paralelo sem avisar antes.
- Comandos que dependem de pasta usam caminho absoluto: `cmd /c "cd /d <caminho> && ..."`. Quando for preciso trocar de pasta no PowerShell, o comando seguinte vai dentro de `if ($?) { ... }`, para não rodar se a troca falhar.
- Antes de qualquer `npm`/`npx` no app, conferir que `X:\programação\DF-RESOLVE-BACKEND\mobile\package.json` tem `"name": "mobile"`.
- Testes com log: sempre neste formato, com `cd /d` absoluto e as aspas do log dobradas dentro do `cmd /c`:
  - Flask, modo padrão: `cmd /c "cd /d X:\programação\DF-RESOLVE-BACKEND && set DF_RESOLVE_DEBUG=0&& .\venv\Scripts\python.exe -u -m df_resolve.app >> ""%TEMP%\<arquivo>.log"" 2>&1"`. O `DF_RESOLVE_DEBUG=0` evita o reloader.
  - Flask e Metro em modo rede: ver abaixo. O Metro leva `--clear` quando há tela nova.
  - Sem terminal interativo, o projeto é aberto pelo "Recently opened" do Expo Go ou por `exp://192.168.0.9:8081`.
  - Um Ctrl+C no Flask não deixa linha no log; um novo início aparece como um novo bloco "Rotas disponíveis".
- Links diretos para telas do app (`exp://192.168.0.9:8081/--/<rota>`): tocar no link numa conversa abre o Chrome, e não o app. Usar a opção "Enter URL manually" do Expo Go.
- Conferência do banco em testes que alteram dados: antes do teste, salvar uma foto com `foto_banco.py <arquivo>.json salvar` (no scratchpad, um arquivo novo por teste; ele recusa sobrescrever) e, depois, `comparar`. A foto guarda só o SHA-256 de cada linha de todas as tabelas; a comparação mostra só tabela e id. O `foto_banco.py` fica no scratchpad da sessão e não é versionado: quando for necessário, deve ser recriado e mostrado ao usuário antes de rodar. Há uma cópia fixa em `X:\programação\DF-RESOLVE-BACKUPS\2026-11-28-fase10-testes\scripts\foto_banco.py`, igual à do scratchpad de 2026-12-08 (SHA-256 começando em `debdb0a9`); fica como alternativa quando a cópia do scratchpad sumir. Na mesma pasta, desde o V4 (2026-12-09): `gerar_png_v4.py` (gera os PNG neutros de teste, só com `zlib`; recusa sobrescrever; SHA-256 começando em `041dca29`) e `lista_fotos_v4.py` (somente leitura: arquivos de `instance/fotos`, denúncia de cada um, formato pelos primeiros bytes, medidas e metadados que sobraram; SHA-256 começando em `07b11123`).
- Em sequências de scripts de teste, rodar um passo por vez e parar na primeira divergência. Nunca encadear vários passos no mesmo comando sem parada entre eles (no 7C, o N6 rodou depois da falha do N5 porque estavam no mesmo comando).
- Testes no celular (prática da Fase 8): um item por vez, uma resposta por item, e parar na primeira divergência. Motivo: no passo 2 da Fase 8, com dois testes combinados, o W7 foi dado como aprovado, mas não aparecia no log (a tela de detalhe sempre faz o GET ao abrir).
- Com o Flask ligado, o `Get-FileHash` do PowerShell recusa o banco em uso ("sendo usado por outro processo") depois de o Flask gravar algo. Para o SHA-256, ler o arquivo com um script Python (que abre o arquivo mesmo com o Flask ligado).
- Os scripts e arquivos auxiliares do scratchpad podem sumir entre sessões: em 14/11/2026, às 16:26:42, as subpastas `fase5` e `fase6` da pasta temporária da sessão perderam os scripts (NÃO EXPLICADO; o usuário não mexeu nelas). Não depender de script antigo sem conferir que ele existe.
- Testes automatizados (pasta `tests/`, só `unittest`, sem dependência nova), a partir da raiz: `.\venv\Scripts\python.exe -I -m unittest discover -s tests -t . -v`. Não precisam do Flask ligado e nunca usam o banco nem as fotos do projeto: os testes de API importam o app de uma cópia temporária do código, com banco vazio, e param com erro se algum caminho sair dela. Nunca importar `df_resolve.app` direto num teste.
- Teste novo só conta como cobertura depois da contraprova: pôr um defeito de propósito numa cópia do código, fora do projeto, e ver o teste falhar.
- A pasta temporária dos testes é apagada no fim, inclusive quando um teste falha ou quebra (`test_a1`). Limite: interromper a bateria com Ctrl+C está NÃO TESTADO, e nesse caso pode sobrar uma pasta `%TEMP%\df-resolve-testes-*`, só com uma cópia do código e dados sintéticos. Não há limpeza automática (decisão do usuário): se sobrar, apagar à mão, com nenhum teste rodando.

### Modo rede (testes com celular)

- O IP `192.168.0.9` vem do DHCP do roteador e pode mudar. Antes de cada teste, conferir com `ipconfig` (adaptador Ethernet). Se mudar, atualizar o `mobile/.env` e os dois comandos abaixo.
- Flask: `cmd /c "cd /d X:\programação\DF-RESOLVE-BACKEND && set DF_RESOLVE_HOST=192.168.0.9&& .\venv\Scripts\python.exe -u -m df_resolve.app >> ""%TEMP%\<arquivo>-servidor.log"" 2>&1"`. O debug desliga sozinho (aparece o aviso e não aparece Debugger PIN). Não usar `0.0.0.0`: abriria o servidor também para a VPN Radmin (26.109.226.136).
- Expo: `cmd /c "cd /d X:\programação\DF-RESOLVE-BACKEND\mobile && set REACT_NATIVE_PACKAGER_HOSTNAME=192.168.0.9&& npx.cmd expo start --clear >> ""%TEMP%\<arquivo>-metro.log"" 2>&1"`. Sem a variável, o QR pode usar o IP da VPN.
- O site antigo chama sempre `http://127.0.0.1:5000`, então só funciona com o Flask em modo padrão. Em modo rede, o Flask não responde em `127.0.0.1`.
- O Metro escuta em todas as interfaces (`0.0.0.0:8081`), inclusive a da VPN Radmin; a variável acima só define o endereço do QR. A VPN está no perfil Público e a regra de firewall da 8081 vale só para o perfil Privado e a sub-rede local, então pela VPN a porta deve estar bloqueada. NÃO VERIFICADO.
- Ao terminar, voltar o Flask ao modo padrão.
- Sempre usar `npm.cmd` e `npx.cmd`, e nunca chamar `npx` com nomes vindos de variáveis.
- Firewall do Windows: duas regras de entrada, perfil Privado, só sub-rede local, criadas pelo usuário como administrador: "DF Resolve - Flask 5000 (rede privada)" e "DF Resolve - Expo Metro 8081 (rede privada)". Para remover (PowerShell de administrador):
  - `Remove-NetFirewallRule -DisplayName "DF Resolve - Flask 5000 (rede privada)"`
  - `Remove-NetFirewallRule -DisplayName "DF Resolve - Expo Metro 8081 (rede privada)"`

### Variáveis de ambiente do backend

- `DF_RESOLVE_SECRET_KEY`: chave da sessão. Sem ela, uma chave temporária é gerada a cada início.
- `DF_RESOLVE_HOST` (padrão `127.0.0.1`), `DF_RESOLVE_PORT` (padrão `5000`), `DF_RESOLVE_DEBUG` (padrão ligado; desligado automaticamente se o host não for local).
- `DF_RESOLVE_REAL_IP_HEADER` (padrão vazio): nome do cabeçalho com o IP real do cliente, usado como chave dos limites quando traz um IP válido; vazio ou inválido usa o `remote_addr`. Só ligar atrás de um proxy que sobrescreva o cabeçalho (no PythonAnywhere: `X-Real-IP`).

## Estrutura verificada

```
df_resolve/
  app.py                     app Flask, config, login manager, erros JSON
  models/models.py           User, Denuncia
  routes/auth_routes.py      /auth/*
  routes/denuncia_routes.py  /denuncias/*
  limiter.py                 Flask-Limiter (limites por IP em /auth/login, /auth/token e /auth/register)
  auth_tokens.py             tokens do app: emissão, leitura do Bearer, revogação
  migracoes/0001_campos_denuncia.py  migração manual: categoria, latitude e longitude; grava user_version 1
  instance/denuncias.db      BANCO EM USO (não versionado)
  denuncias.db               BANCO LEGADO, não usado pelo código; preservar
frontend/                    web antigo (login, register, denuncia funcionam; index.html quebrado)
instance/                    pasta vazia na raiz, sem uso
mobile/                      app Expo SDK 58, Expo Router, JavaScript
  app/_layout.js             SessaoProvider, splash e Stack.Protected
  app/(app)/_layout.js       Stack logado, com botão Sair
  app/(app)/index.js         Minhas Denúncias (rota "/"): id maior primeiro, recarga ao ganhar foco, trava de toque duplo; cartão com selo de status e categoria no topo; Nova denúncia em rodapé fixo
  app/(app)/nova.js          nova denúncia (POST /denuncias/): categoria obrigatória no app, contadores, localização opcional, trava de toques repetidos
  app/(app)/denuncia/[id].js detalhe, edição (PATCH só dos campos alterados) e exclusão com confirmação; só leitura se não for Pendente (com "Categoria" e "Localização"); "Status" em selo no topo, com rótulo em 16
  app/login.js               login por POST /auth/token
  app/cadastro.js            cadastro com confirmação de senha e login automático
  app/diagnostico.js         teste de conexão (GET /auth/check), sem login
  components/ui.js           cores (papéis da paleta), tipo (escala), Tela (insets.bottom e keyboardVerticalOffset = altura do cabeçalho), Campo (rótulo por accessibilityLabelledBy), CampoSenha (Mostrar/Ocultar, V8), SeletorCategoria, Filtro (em linhas, V1), Botao, Link (com `dica` opcional), LinkConfiguracoes (V6 + E4), Mensagem, SeloStatus
  components/BotaoSair.js    Sair no cabeçalho (alvo de 48 dp)
  contexts/sessao.js         sessão; token só em memória e no expo-secure-store
  services/api.js            requisições, Bearer, tempo limite (8 s; 5 s no logout), erros
  utils/validacao.js         regras copiadas de auth_routes.py e denuncia_routes.py (limites 100/200/2000, CATEGORIAS, limites e 5 casas da localização)
  utils/localizacao.js       expo-location: permissão de primeiro plano, GPS ligado, posição com limite de 15 s; devolve { localizacao } ou { aviso }
  .env.example               modelo versionado
  .env                       EXPO_PUBLIC_API_URL (não versionado)
requirements.txt
tests/                       testes automatizados (unittest), só com dados sintéticos
  ambiente.py                cópia temporária do código com banco vazio, para os testes de API
  dados_fotos.py             JPEG e PNG sintéticos (GPS sempre 0,0)
  test_fotos.py              limpeza de metadados do fotos.py (13 testes)
  test_foto_api.py           regras da foto na API, I1 a I13, e test_a1 (14 testes)
.gitignore                   inclui .vscode/ (configurações locais do editor) e o bloco do Impeccable (temporários em .impeccable/)
PRODUCT.md                   contexto do produto para a skill Impeccable (plataforma android)
CLAUDE.md
```

- `EXPO_PUBLIC_API_URL` fica embutida no app: nunca colocar segredos em variáveis `EXPO_PUBLIC_*`.
- Versões no `mobile/package.json`: expo ~58.0.22, react 19.3.0, react-dom 19.3.0, react-native 0.88.1, expo-router ~58.0.29, expo-secure-store ~58.0.2, expo-location ~58.0.21. Node v22.20.0, npm 10.9.3.
- `mobile/app.json` não tem o plugin do `expo-location`: ele só vale para um app instalado (o Expo Go usa as próprias permissões). PROPOSTA para quando houver build: `["expo-location", { "locationWhenInUsePermission": "O DF Resolve usa a sua localização só quando você toca em Usar minha localização.", "isAndroidBackgroundLocationEnabled": false, "isIosBackgroundLocationEnabled": false }]` (testado só em memória, sem o app.json do projeto).
- Android de borda a borda (obrigatório no SDK 58): a `Tela` soma `insets.bottom` ao padding de baixo (L1) e usa `keyboardVerticalOffset = useHeaderHeight()` de `expo-router/react-navigation` (L2). Na lista, o `insets.bottom` fica no rodapé fixo do botão Nova denúncia (Fase 8).
- Export de referência (`expo export`, Android): 1165 módulos (7C, e igual em todos os passos da Fase 8). Antes: 1156 (Fase 6 e 7B sem L2), 1157 (L2, NÃO MEDIDO: o módulo a mais deduzido é o index.js de `expo-router/react-navigation`).

## Dependências instaladas no venv (verificado)

Flask 2.3.2, Flask-Cors 3.0.10, Flask-Login 0.6.2, Flask-SQLAlchemy 3.0.3, SQLAlchemy 2.0.41 (fixado no requirements desde a Fase 9, com click, MarkupSafe, typing_extensions, blinker, itsdangerous e Jinja2; o greenlet não é fixado), Werkzeug 2.3.6.
Não atualizar isoladamente: Werkzeug 3 remove o hash `sha256` e exige Flask-Login 0.6.3 ou superior.
Flask-Limiter 4.1.1, com dependências fixadas no requirements: limits 5.8.0, ordered-set 4.1.0, Deprecated 1.3.1, wrapt 1.17.3, packaging 26.3. As versões mais novas de Deprecated (3.0.1) e wrapt (2.5.2) tinham menos de uma semana em 2026-11-03.

## Modelos (verificado)

- `User`: id, username (String 80, único), password (String 255 no modelo, hash `scrypt`).
  O banco em uso foi criado com VARCHAR(120); o SQLite não impõe o tamanho e grava hashes de 162 caracteres (testado). Outro banco exigiria migração.
- `Denuncia`: id, titulo (100), descricao (Text), endereco (200), status (padrão "Pendente", só no Python; o banco não tem valor padrão), user_id (FK user.id), categoria (String 30), latitude (Float), longitude (Float). As três últimas aceitam NULL (denúncias antigas) e vieram da migração 0001.
- A chave primária não tem `AUTOINCREMENT`: quando a denúncia de maior id é excluída, o número volta a ser usado (visto com a 28 e a 30 na Fase 7).
- Banco em uso: `PRAGMA user_version` = 1 depois da migração 0001. Um banco criado do zero pelo `create_all` nasce com as três colunas, mas com `user_version` 0; nesse banco a 0001 para sem alterar nada (estado "colunas presentes com versão 0"). Pendência para uma futura migração 0002.
- `AuthToken` (tabela `auth_token`): id, token_hash (String 64, único, SHA-256 em hex), user_id (FK user.id, com índice), created_at, expires_at, revoked_at (vazio enquanto ativo). Datas em UTC sem fuso. O token em texto nunca é gravado.
- Não existe data de criação. Foto e papel de administrador vieram na Fase 10 (migração 0002).

## API atual (verificado e testado)

Todas as respostas de erro usam JSON no formato `{"message": "..."}`.

| Método | Rota | Auth | Corpo |
|---|---|---|---|
| POST | /auth/register | não | username (3 a 80, letras, números, `.` `_` `-`), password (8 a 128) |
| POST | /auth/login | não | username, password (cria sessão por cookie, Flask-Login) |
| POST | /auth/logout | sim | |
| GET | /auth/check | não | |
| POST | /denuncias/ | sim | titulo (até 100), descricao (até 2000), endereco (até 200); opcionais: categoria e o par latitude/longitude (regras abaixo) |
| GET | /denuncias/ | sim | lista apenas as denúncias do usuário logado |
| POST | /auth/token | não | username, password. 200 com `token`, `token_type: Bearer` e `expires_at` (30 dias), `Cache-Control: no-store`. Não cria cookie |
| POST | /auth/token/revoke | Bearer | revoga o token enviado; inválido, expirado ou revogado: 401 |
| GET | /auth/me | sim | `{id, username}` |
| GET | /denuncias/<id> | sim | `{id, titulo, descricao, endereco, status, categoria, latitude, longitude}` (null nas antigas). Denúncia de outro dono ou inexistente: 404 igual |
| PATCH | /denuncias/<id> | sim | parcial: titulo, descricao, endereco (mesmos limites, com `strip`), categoria e o par latitude/longitude. Campo fora desses: 400 "Só é possível editar título, descrição, endereço, categoria e localização." Corpo sem nenhum campo: 400. Status diferente de "Pendente": 409 (antes de validar o corpo) |
| DELETE | /denuncias/<id> | sim | exclusão física. Status diferente de "Pendente": 409 |

- "Auth sim" aceita cookie de sessão ou `Authorization: Bearer <token>` (pelo `request_loader`). Com os dois, vale a sessão.
- O token só é aceito no cabeçalho, nunca na URL. Cabeçalho malformado é tratado como ausente (401). `/auth/check` também reconhece o Bearer. `POST /auth/logout` com Bearer revoga o token.
- Token: 43 caracteres (`secrets.token_urlsafe(32)`); no banco só o SHA-256.
- Sem login: 401 JSON. Corpo inválido: 400 JSON. Erro inesperado: 500 JSON, com traceback no terminal.
- O dono da denúncia vem sempre de `current_user`, nunca do cliente.
- Não existe rota de alteração de status. Nos testes, o status só mudou por script autorizado (`status_denuncia.py`).
- Id que não é número inteiro (`/denuncias/abc`, `/denuncias/-1`): 404 no GET e 405 JSON no PATCH e no DELETE, por causa da rota de arquivos do frontend em `/` (`static_url_path="/"`). Contrato aceito no 6A. O app recusa esses ids antes de chamar o servidor.
- `POST /denuncias/` ignora campos extras (`status`, `user_id`, `id`): a denúncia nasce Pendente e do usuário logado.
- Categoria: opcional na API, obrigatória no app ("Escolha uma categoria."). Chaves: `buraco`, `iluminacao`, `lixo`, `calcada`, `sinalizacao`, `arvore`, `esgoto`, `outros` (os rótulos ficam no app). Quando vem no corpo, tem que ser exatamente uma das chaves: `null`, vazio, maiúsculas, espaços e qualquer tipo que não seja texto dão 400 "Categoria inválida. Use uma destas: ...". Não dá para apagar a categoria pela API.
- Localização: opcional e sempre em par. Só um dos dois, ou um `null` com um número: 400 "Envie latitude e longitude juntas.". Texto, bool, NaN, Infinity, 1e400, inteiro enorme, lista, objeto ou fora de -90 a 90 / -180 a 180: 400 "Localização inválida.". Os limites valem. O servidor arredonda a 5 casas. Os dois `null` removem no PATCH e valem como "sem localização" no POST.
- A localização é dado pessoal: só é enviada com um toque explícito em "Usar minha localização", e só o dono a vê.
- Tamanho da foto (`PUT /denuncias/<id>/foto`): até 5 MB, inclusive, é aceita. Acima de 5 MB: 400 "A foto deve ter no máximo 5 MB.". Corpo acima de 6 MB (`MAX_CONTENT_LENGTH`, que conta também o envelope do multipart): 413 "Arquivo grande demais. Envie uma foto de até 5 MB.". Os dois em JSON.
- CORS liberado só para `http://127.0.0.1:5500` (Live Server). O app nativo não depende de CORS.
- Limites por IP (`request.remote_addr`, ou o cabeçalho de `DF_RESOLVE_REAL_IP_HEADER` quando configurado; `X-Forwarded-For` é ignorado):
  - POST /auth/login e POST /auth/token, com contadores compartilhados (`shared_limit`, escopos `login_total` e `login_falhas`): 5 falhas (401) por minuto e 20 por hora; 30 requisições por minuto no total.
  - POST /auth/register: 3 por minuto e 10 por hora.
  - Estourou: 429 com `{"message": "Muitas tentativas. Aguarde um pouco e tente novamente."}` e `Retry-After`.
  - Nenhuma outra rota é limitada. Preflight OPTIONS não conta.
- Contadores em memória: zeram ao reiniciar o servidor ou quando o reloader do debug recarrega.

## Histórico

- Fase 0 (auditoria): concluída.
- Fase 1 (segurança base): concluída e testada.
  - Commit `7ef47cb`: `.gitignore`, bancos e `.pyc` removidos do versionamento.
  - Commit `462d6c8`: 401/400 em JSON, validação de entrada, SECRET_KEY por ambiente, host/porta/debug configuráveis.
  - Push da Fase 1 feito (`origin/main` em `462d6c8` na época).
  - Os bancos continuam no histórico do primeiro commit (`9f2627a`). São dados de teste; o usuário decidiu não reescrever o histórico.
- Fase 2 (hash de senha): implementada e testada em 2026-11-03. Commit `5708667`.
  - Cadastro com `scrypt`. Login correto com hash antigo converte para `scrypt`; se a gravação falhar, o login continua e a conversão é refeita no próximo acesso (aviso no log, sem hash e sem traceback).
  - Backup antes da fase: `X:\programação\DF-RESOLVE-BACKUPS\2026-10-31-antes-fase2`. A pasta foi criada em 2026-11-03; o nome segue o plano de 2026-10-31 e não deve ser alterado.
  - Testes T1 a T15 aprovados. T15: o banco legado `df_resolve/denuncias.db` tem SHA256 idêntico ao do backup.
  - Dados de teste criados: usuários `fase2_legado`, `fase2_legado2`, `fase2_novo` e denúncias 7 e 8. Eles permanecem no banco em uso e só podem ser removidos com autorização do usuário.
  - Push feito: `origin/main` em `25dd2e4` (inclui `f61d781`, `5708667`, `5c08569` e `25dd2e4`).
- Limite de tentativas (Flask-Limiter): implementado e testado em 2026-11-03. Commit "feat(auth): limita tentativas de login e cadastro por IP com Flask-Limiter".
  - Motivo: cada verificação `scrypt` usa cerca de 32 MB de memória (calculado pelos parâmetros N=32768 e r=8, não medido) e o login leva de 0,16 a 0,20 s (medido com `curl.exe`, tempo total da requisição). Sem limite, tentativas repetidas permitiam adivinhar senhas e sobrecarregar o servidor.
  - Testes L1 a L14, reinício (contadores zeram) e navegador (alert com a mensagem do 429) aprovados.
  - Dado de teste criado: usuário `limite_teste`. Ele permanece no banco em uso e só pode ser removido com autorização do usuário.
- Fase 3 (esqueleto Expo e conexão pela rede): implementada e testada em 2026-11-03. Commit "feat(mobile): cria app Expo SDK 58 com Expo Router e teste de conexao com a API".
  - Criado com `create-expo@5.1.6`, template `blank@sdk-58`; `App.js`, `index.js` e `LICENSE` do template removidos. Backend sem alteração.
  - Testes C1 a C12 aprovados: em modo rede o Flask escuta só em 192.168.0.9, `/console` dá 404, localhost e o IP da VPN não respondem; o celular (Expo Go, Android) mostra 200 com `logged_in: false`, erro sem travar com o Flask desligado, volta ao religar e mostra erro de URL ausente com `EXPO_NO_DOTENV=1`; `/auth/check` não tem limite.
  - Nenhum dado criado no banco.
- Fase 4 (autenticação por token opaco): implementada e testada em 2026-11-04 e 2026-11-05. Commit "feat(auth): adiciona autenticacao por token opaco para o app mobile".
  - Backup antes da fase: `X:\programação\DF-RESOLVE-BACKUPS\2026-11-04-antes-fase4`.
  - Tabela `auth_token` criada pelo `db.create_all()`, ensaiado antes numa cópia (só `CREATE TABLE` e `CREATE INDEX`).
  - Testes M1, M2, R0, F1 a F17 e F14b aprovados. A busca no log não verificou os cookies de sessão (o curl apagou os valores no logout).
  - Dados de teste criados: usuário `fase4_teste`; denúncias 9 e 11 (de `fase4_teste`) e 10 (da conta `teste_fase2`, do usuário); 4 linhas em `auth_token`, todas de `fase4_teste`, revogadas ou expiradas (a linha 3 teve o `expires_at` alterado à mão no F9). Só podem ser removidos com autorização do usuário.
  - A conta `teste_fase2` foi convertida para scrypt no login pelo navegador.
- Fase 5 (cadastro, login e logout no app): implementada e testada em 2026-11-05 e 2026-11-06. Commit `603197c`.
  - Backup antes da fase: `X:\programação\DF-RESOLVE-BACKUPS\2026-11-05-antes-fase5`. Backend e banco sem alteração de código ou esquema.
  - Incidente: a primeira instalação do `expo-secure-store` rodou dentro de `mobile\node_modules\expo-router`, porque a troca de pasta falhou. O `mobile\node_modules` foi recriado com `npm ci` a partir do lockfile; nenhum arquivo versionado foi afetado.
  - O `react-dom` foi alinhado a 19.3.0 (versão do SDK), o que eliminou o conflito do `npm ls` e a necessidade do `--legacy-peer-deps`.
  - Testes P1 a P3, T1 a T20, T17b, T10r e T17r aprovados.
  - Lacuna: no bloco D, dois inícios do Flask não aparecem no log; o T15b foi aprovado só pela tela, e o T20 não cobre a saída desses dois processos.
  - Dados de teste criados: usuário `fase5_teste`; tokens ids 6 e 8 a 13 (`fase5_teste`) e 5 e 7 (`teste_fase2`), todos revogados (ids 8, 9, 10, 11 e 13 revogados por script, com autorização). Só podem ser removidos com autorização do usuário.
  - A conta `fase4_teste` não serve mais para testes de login: a senha foi apagada na limpeza da Fase 4.
- Fase 6 (detalhe, criação, edição e exclusão de denúncias no app): implementada e testada de 2026-11-06 a 2026-11-09.
  - Backup antes da fase: `X:\programação\DF-RESOLVE-BACKUPS\2026-11-06-antes-fase6`. Esquema do banco sem alteração.
  - 6A (backend), commit `c77b3a5`: `GET`, `PATCH` e `DELETE /denuncias/<id>`, só do dono. Testes A1 a A16 aprovados (A16: 0 tokens no log).
  - 6B (criar e listar no app), commit `d2173ed`: testes P2, P3 e B1 a B12 aprovados.
  - 6C (editar e excluir no app), commit `aae9ef0` (push feito): testes C1 a C15 aprovados, com estas notas:
    - C6: um único `PATCH`, mas os toques que sobraram abriam o cartão duas vezes na lista. Corrigido no 6D.
    - C10: a conferência das outras linhas foi só parcial (sem foto antes). Daí a regra do `foto_banco.py`, usada do C12 em diante.
    - C13 original: inconclusivo, NÃO VERIFICADO. Causa provável: o link tocado na conversa abriu o Chrome e não chegou ao app. Repetido com "Enter URL manually": um único `GET /denuncias/15 404`, nenhum pedido com `abc`. No meio, o usuário saiu e entrou de novo (token 21 revogado, 22 criado).
  - 6D (trava de toque duplo na lista), commit `d206813`: testes T1 a T7 aprovados. T3 e T6 valem só pela tela; T4 aprovado pela tela e pelo log, e o cancelamento do temporizador foi verificado por revisão do código (a corrida não é reproduzível à mão).
  - Módulos: o `expo export` foi de 1154 (Fase 5) para 1156 (6C e 6D). O bundle de desenvolvimento do Metro é outra medida: 1291 no 6B e 1292 no 6D. A diferença de 1 e as linhas `Bundled ... (1 module)` ficam NÃO INVESTIGADAS, sem indicação de erro; a hipótese é que o Expo Go recarregou o app (NÃO VERIFICADA).
  - Duas atualizações seguidas da lista no log (C13 repetido): NÃO VERIFICADO, sem indicação de falha.
  - Dados de teste criados (só podem ser removidos com autorização do usuário):
    - usuários `fase6_teste` e `fase6_outro`, sem senha conhecida (como a `fase4_teste`);
    - denúncias 12 e 18 (`fase6_teste`, Pendente), 14 (`fase6_teste`, "Em análise" por script), 15 (`fase6_outro`), 16 e 17 (`fase5_teste`, pelo site), 20 (`fase5_teste`, "Em análise" por script no C7) e 21 (`fase5_teste`, título "Teste C11"). A 13 e a 19 foram excluídas nos testes;
    - tokens 14 a 22, todos revogados (17, 20 e 22 por script, com autorização). Ao fim da fase, 0 tokens ativos em todas as contas, e 0 tokens nos logs do 6C e do 6D.
- Fase 7 (novos campos: categoria e GPS): implementada e testada de 2026-11-11 a 2026-11-16.
  - Decisões: D1 a Fase 7 passou a ser a dos novos campos (estados, mensagens e acabamento viram a Fase 8); D2 migração por script manual versionado, sem dependência nova; D3 categoria obrigatória no app e opcional na API; D5 qualquer coordenada válida; D6 5 casas; D7 GPS sempre opcional e explícito; D13 sem `precisao_m`. Foto (D8 a D12) adiada.
  - Backup antes da fase: `X:\programação\DF-RESOLVE-BACKUPS\2026-11-11-antes-fase7` (SHA256 conferido pelo usuário).
  - Hashes de referência do banco em uso: `62F2B11A50A97B78493F59080C917F5569AABA758FB26F256594EF2020D378EC` antes da Fase 7; `61257765538482B2B59A6893BCD966250C138F191D580B8C5FD0614FA137EBDA` logo depois da migração 0001. Banco legado sempre `77D1C28D999ED978F2BBEF44905D850C3CAD7AC0C65E284A9E49DCEAA018290D`.
  - 7.0 (diagnóstico, só leitura) e 7A (migração 0001 e categoria no backend), commit `e42bd71`.
    - Ensaio em cópias E0 a E8 aprovado: rodar duas vezes (idempotente), estados parciais (para sem alterar nada, inclusive o `user_version`), hash das colunas antigas igual, código antigo sobre a cópia migrada, reversão por cópia e por `DROP COLUMN`, e falha forçada antes do COMMIT (tudo desfeito). A migração real deu um arquivo idêntico ao do ensaio.
    - Reversão principal: reverter o commit do código (as colunas extras com NULL não afetam o código antigo); o backup protege contra corrupção.
    - Testes K0 a K12 aprovados (K0 com o código antigo sobre o banco migrado; K11 no site antigo).
  - 7B (categoria no app), commit `705d319`: testes G1 a G15, L1 e L2 aprovados.
    - G5 feito na denúncia 28, e não na 21. O G13 e o G7 da primeira tentativa ficaram só pela tela, sem pedidos no log (NÃO VERIFICADO); repetidos e aprovados pelo log.
    - L1: na Nova denúncia e no Detalhe editável, o último botão ficava atrás da barra de navegação (três botões) do Android de borda a borda. Corrigido com `insets.bottom` na `Tela` e na lista.
    - L2: com o teclado aberto, o fim da tela ficava atrás do teclado, porque o `KeyboardAvoidingView` não contava o cabeçalho. Corrigido com `keyboardVerticalOffset = useHeaderHeight()`; com o teclado aberto sobra um espaço vazio médio embaixo.
    - O app foi reaberto (`GET /auth/me`) antes de vários testes; a causa não foi investigada.
  - 7C (GPS), na branch `fase7c-gps` (mergeada no `main` (avanço simples) e enviada ao GitHub em 2026-11-16): commits `5ebf965` (API) e `e822cd8` (app).
    - 7C-A: testes H0 a H14 aprovados (curl, site antigo e busca de tokens).
    - Instalação: `expo-location ~58.0.21`, que subiu dois pacotes indiretos, `@expo/image-utils` 0.12.6 para 0.12.7 e `@expo/require-utils` 58.0.5 para 58.0.6 (aceitos em 2026-11-12, com o export sem aviso novo).
    - 7C-B: testes I1 a I13 aprovados, exceto o I11. Ressalvas NÃO VERIFICADAS do I7 ao I9: o corpo de cada PATCH (o log não mostra), os estados intermediários (só o estado final foi lido) e a localização igual no I9. I11 (tempo esgotado): NÃO TESTADO, não dá para provocar à mão. I4 a I6 (permissão negada, bloqueada e GPS desligado) aprovados só pelo relato, sem os textos anotados.
    - Banco criado do zero (cópia do pacote no scratchpad, test_client, sem servidor): N2 a N4 e N6 aprovados (as três colunas existem e a API grava e lê a localização). N5 (a 0001 sobre esse banco): NÃO VERIFICADO por falha do script auxiliar, não da migração; o `user_version` ficou 0.
  - Dados de teste criados (só podem ser removidos com autorização do usuário; as senhas das contas novas ficavam só em arquivos do scratchpad, que serão apagados na limpeza):
    - usuários `fase7_teste` (14), `fase7_outro` (15), `fase7c_teste` (16) e `fase7c_outro` (17);
    - denúncias 22 a 27 (`fase7_teste`; a 25 "Em análise"), 28 (`fase5_teste`, pelo site; reaproveitou o id), 29 (`fase5_teste`), 30 a 35 e 37 (`fase7c_teste`; a 30 reaproveitou o id da excluída no G9; a 31 "Em análise"), 36 (`fase7c_outro`), 38 (`fase5_teste`, pelo site no H13; reaproveitou o id da excluída no H11) e 39 a 41 (`fase5_teste`, a 39 com a localização real de teste do usuário, que não deve ser repetida em documentos);
    - a 21 (`fase5_teste`) ganhou a categoria `calcada`, o título "Teste C11 I9" e localização;
    - tokens 23 a 32, todos revogados. Ao fim da fase, 0 tokens ativos em todas as contas e 0 tokens nos logs.
- Fase 8 (visual), na branch `fase8-visual` (mergeada no `main` em 2026-11-16, commit `6e5e34f`, e enviada ao GitHub): implementada e testada em 2026-11-16, com a skill Impeccable (auditoria nativa feita lendo as instruções da skill, sem `impeccable context` e sem baixar binário).
  - IMPLEMENTADO:
    - `81546d1`: PRODUCT.md (Positioning em aberto; contexto de uso marcado como hipótese de projeto) e bloco do Impeccable no `.gitignore`. O `.impeccable/config.json` não foi gravado.
    - `417b88b`: paleta verde por papéis em `ui.js` (`cores`) e escala de tipo (`tipo`: 12, 14, 16, 20 e 24), com contraste conferido por script (primária 6,5:1; borda 4,8:1).
    - `aa8a621`: alvos de 48 dp no Link, nos chips (raio 24) e no Sair, por `minHeight` e sem `hitSlop`; rótulo visível ligado ao campo (`accessibilityLabelledBy` com `useId`, só no Android); tamanho 15 trocado por 16.
    - `3388861`: selo de status (Pendente e Em análise, com texto sempre visível) na lista e no detalhe; cartão com selo e categoria no topo e endereço à esquerda; Nova denúncia num rodapé fixo.
    - `22665d7`: rótulo "Status" do detalhe em 16; tamanhos restantes pela escala; indicadores de carregamento na cor primária; retorno de toque no Link e no Sair; papel `sucessoFundo`.
  - Auditoria nativa (leitura do código, sem aparelho): 10/20 antes da fase e 13/20 depois do `22665d7`.
  - Decisões do usuário: direção B (verde floresta, primária `#1B6B3A`); borda escura do cartão aceita; "Status" em 16 só no detalhe; Positioning do PRODUCT.md em aberto; Nova denúncia em rodapé fixo.
  - Testes no celular com a conta `fase7c_teste`, sem gravar denúncias: V1 a V9, W1 a W8, W10, X1 a X14 e Y1 a Y12 aprovados. Em todos os passos, P2 (export com 1165 módulos) e P3 (nenhum `console`) aprovados, e foto do banco antes e depois: `denuncia` e `user` sem mudança.
  - W7 do passo 2: na primeira rodada, com dois testes combinados, o W7 foi dado como aprovado, mas não aparecia no log (a tela de detalhe sempre faz o GET ao abrir). Repetido sozinho e confirmado pelo log (GET da 35). Daí a prática de teste registrada em "Ambiente".
  - NÃO VERIFICADO:
    - W9: o rótulo acessível (`accessibilityLabelledBy`) com o TalkBack.
    - V10: uso ao ar livre, sob sol (hipótese do PRODUCT.md).
    - A engrenagem do Expo Go como causa da sobreposição vista sobre o botão Nova denúncia (provável, não confirmada).
    - Tamanhos dos alvos e alturas: calculados pelo código, não medidos no aparelho.
  - Dados de teste: tokens 33 a 39, todos da `fase7c_teste` e revogados. Nenhuma denúncia ou conta criada, alterada ou excluída. Ao fim, 0 tokens ativos e 0 tokens nos logs `df-fase8-*`.
- Fase 9 (hospedagem e APK): de 2026-11-16 a 2026-11-17. Merge da `fase9-apk` no `main` (avanço simples, `6842f21`) e push em 2026-11-17.
  - Backend no PythonAnywhere, usuário Baycad, `https://baycad.pythonanywhere.com` (HTTPS forçado), com banco novo (não é cópia do local). A chave da sessão fica em arquivo fora do Git no servidor. A variável `DF_RESOLVE_REAL_IP_HEADER=X-Real-IP` é definida na configuração do servidor, fora do Git.
  - Commit `7bc8f68`: o limitador usa o IP real do cliente atrás do proxy. Sem isso, todos dividiam o IP do proxy (achado no S13). Testes locais L1 a L4 aprovados; no servidor, H0 e H1 aprovados (o proxy sobrescreve um `X-Real-IP` forjado).
  - Testes no servidor S1 a S13 aprovados. Dados no servidor: uma conta de demonstração, com a senha só em arquivo local fora do Git, e uma denúncia.
  - APK via EAS, commits `e749f6a`, `cf18bf7` e `6842f21`: pacote `com.dfresolve.app`, nome "DF Resolve", `projectId` vinculado (owner `baycad`), permissões não usadas bloqueadas (`blockedPermissions`), plugin do `expo-location` sem segundo plano, e perfil `preview` (APK, distribuição interna) com `EXPO_PUBLIC_API_URL=https://baycad.pythonanywhere.com` e `requireCommit`. O pacote do `eas build:inspect` foi auditado: só os arquivos versionados e um `.git` raso com 1 commit.
  - Testes A1 a A10 aprovados.
  - NÃO VERIFICADO: o comportamento do servidor gratuito no limite de CPU; as permissões do manifesto final (conferidas só no aparelho).
  - Diferença conhecida: `greenlet` 3.2.3 no venv local e 3.5.6 no servidor (não fixado; o projeto não usa o modo assíncrono do SQLAlchemy).

- Fase 10 (admin, foto e visual), na branch `fase10-admin-foto-design` (PR aberto em 2026-11-28; não mergeado).
  - API: migração `0002_admin_foto.py` (`user.is_admin` e `denuncia.foto`; aceita banco com `user_version` 0 ou 1 e grava 2), `df_resolve/scripts/marcar_admin.py` (marca o admin por usuário), `fotos.py` (JPEG/PNG pelos primeiros bytes, até 5 MB, nome aleatório em `instance/fotos/`), rotas `PUT/GET/DELETE /denuncias/<id>/foto` e `/admin/*`. `POST /denuncias/` passou a devolver também `denuncia`. Status: Pendente, Em análise, Resolvida, Rejeitada.
  - App: `expo-image-picker ~58.0.10` (instalado pelo `npm install`, versão do `bundledNativeModules.json`, porque o `expo install` não alcançou a API do Expo na nuvem), tela `(app)/admin`, foto na nova denúncia e no detalhe, visual novo (fundo `#F3F6F4`, cartões brancos, cabeçalho verde, ícones por categoria em emoji, filtros, resumo, andamento). Mensagem de falta de rede sem "Flask" e "Wi-Fi".
  - Testado na nuvem: 38 testes da API com `test_client` sobre bancos de teste (cópias criadas do zero, nunca o banco real) e a migração em bancos com `user_version` 0 e 1, duas vezes cada. `expo export` Android: 1175 módulos, sem erro.
  - NÃO TESTADO: app no celular (câmera, galeria, visual), APK, servidor.
  - Para publicar: backup do banco do servidor, `git pull`, migração 0002, `marcar_admin.py`, reload da web app, novo APK pelo EAS.
  - Banco local em 2026-11-28: a migração 0002 já estava aplicada (`user_version` 2) antes da cópia `df_resolve/instance/denuncias_backup_2026-11-28.db` (15:32), feita pelo usuário. Quem a aplicou: NÃO VERIFICADO (provavelmente uma sessão anterior do Claude Code). O usuário rodou a 0002 depois dessa cópia (no estado `user_version` 2 ela não altera nada) e o `marcar_admin.py` para `lucasadmin`, cuja senha não é conhecida. Não há backup de antes da 0002 na pasta `DF-RESOLVE-BACKUPS` (o último é `2026-11-11-antes-fase7`).
  - Ainda em 2026-11-28, entre 15:34 e 15:39 (explicado pelo usuário): ele criou a conta `admin_df` (id 19) pelo cadastro do app, rodou o `marcar_admin.py` para ela e o `--remover` para a `lucasadmin` (id 3), e entrou, saiu e entrou de novo com a `admin_df` (tokens 51, revogado, e 52, ativo no Expo Go). Backup feito depois disso, num PowerShell comum: `X:\programação\DF-RESOLVE-BACKUPS\2026-11-28-fase10-testes`, com SHA256 conferido (`4F49A7C310C9B1E04A223337F544D791A8B418D14E9362FC1E9C94FA816D72EF` para o banco em uso; legado igual ao de sempre). É o ponto de partida dos testes da Fase 10 no celular.
  - Testes no celular (2026-11-28, modo rede, logs `df-fase10-*`): P1 a P4, A1, C2a e C2b aprovados (contas novas `admin_df`, id 19, admin, e `comum_df`, id 20, comum).
  - F1, DIVERGÊNCIA: o envio da foto falha no app. A denúncia 43 (`comum_df`) foi criada sem foto e o app mostrou "Sem conexão com o servidor...". Nenhum `PUT /denuncias/43/foto` chegou ao Flask e a pasta `instance/fotos` não foi criada. Causa (pela leitura do código do SDK): no Expo SDK 58 o `fetch` global é o `expo/fetch` (`node_modules/expo/src/winter/runtime.native.ts`), que monta o multipart em JavaScript e não aceita a parte `{ uri, name, type }` do FormData do React Native (`convertFormData.ts` lança "Unsupported FormDataPart implementation" antes de abrir a conexão). O `catch` do `api.js` transformava qualquer erro em `'rede'`. Os 38 testes da nuvem eram só do servidor (`test_client`). Correção autorizada: envio da foto por `XMLHttpRequest` (o do React Native, que lê o arquivo no código nativo) e separação entre falha de conexão e erro inesperado.
  - F1, NÃO EXPLICADO: o usuário relata que, depois do Registrar, o app foi direto ao detalhe da 43, sem o alerta "Denúncia registrada sem a foto", e com o aviso "Sem conexão..." já na seção Foto do local, sem nenhum toque no detalhe. Pelo código, isso não é alcançável: o `nova.js` mostra o alerta e faz `router.replace`, e o `avisoFoto` do detalhe só muda com um toque em Câmera, Galeria ou Remover foto. O log também não bate com o `replace` (um `GET /denuncias/` e 4 s até o `GET /denuncias/43`). O comportamento desejado é o alerta e o detalhe sem aviso.
  - Depois da correção do envio: E1 (export com 1175 módulos, sem erro) e E2 (nenhum `console`) aprovados.
  - F3, DIVERGÊNCIA PARCIAL: Galeria no detalhe da 43. `PUT /denuncias/43/foto 200`; o arquivo (`instance/fotos/`, JPEG completo de 14 144 bytes, 430 x 323, EXIF só com largura, altura, orientação e LightSource, sem GPS) e o campo `foto` foram gravados. Mas o `GET /denuncias/43/foto?v=...` do `<Image>` deu 401, e a tela mostrou "Não foi possível carregar a foto.". O JavaScript do React Native passa os `headers` do `source` ao Android; a hipótese (NÃO VERIFICADA) é que o carregador de imagens do Expo Go não envie o cabeçalho. Correção autorizada: baixar a foto por `XMLHttpRequest` com o Bearer e entregar ao `<Image>` um endereço `data:` (sem dependência nova).
  - Depois da correção da exibição (`api.baixarFoto` e cache em memória de até 20 fotos em `components/Foto.js`): E1 (1175 módulos) e E2 aprovados; F3b (foto no detalhe da 43) e F3c (miniatura na lista) aprovados. No log, um único `GET /denuncias/43/foto?v=1a8fcfde 200`, vindo da miniatura; o detalhe usou o cache.
  - F4a (cancelar a remoção), F4b (remover: `DELETE /denuncias/43/foto 200`, arquivo apagado de `instance/fotos`, `foto` NULL) e F4c (miniatura some da lista) aprovados. F2 (sair da câmera sem foto, sem pedido no log) aprovado.
  - F5a: com a permissão de câmera tirada nas configurações e um "Não permitir", o app mostrou o aviso de bloqueada (`canAskAgain` false), coerente com o código; causa provável (NÃO VERIFICADA): o Android contou a retirada nas configurações como recusa anterior. F5b (a janela não reaparece): NÃO TESTADO. F5c: com "Perguntar sempre" e um "Não permitir", o aviso de negada apareceu: aprovado. No Android, a janela de permissão é do sistema ("Permitir que o app Expo Go tire fotos e grave vídeos?"); o texto do `app.json` vale para o iOS.
  - Foto de 430 x 323: a imagem escolhida na galeria era uma imagem baixada da internet (corrigido pelo usuário; antes tinha sido dada como foto da câmera). Confirmado no F1b: a foto da câmera chegou com 3072 x 2304 (345 413 bytes); o seletor não reduz a foto.
  - F1a (câmera na Nova denúncia, sem enviar) e F1b (registrar com foto: `POST /denuncias/ 201`, `PUT /denuncias/44/foto 200`, volta à lista sem alerta, miniatura no cartão da 44) aprovados no fluxo.
  - F1b, DIVERGÊNCIA DE PRIVACIDADE: o arquivo da foto da câmera tinha EXIF com GPS preenchido (latitude e longitude), fabricante, modelo, software e datas, sem o toque em "Usar minha localização" (contraria a D7 e a LGPD). Causa: o `exif: false` do `utils/foto.js` só decide se o EXIF volta ao JavaScript; o app de câmera do Android grava o GPS, o recorte preserva e o `fotos.py` gravava o arquivo como veio. O servidor do PythonAnywhere ainda não tem a Fase 10. A foto foi removida pelo app (`DELETE /denuncias/44/foto 200`): o arquivo foi apagado de `instance/fotos` e o campo `foto` da 44 voltou a NULL. Não apareceu na galeria do celular. Correção proposta: limpar os metadados no `fotos.py` antes de gravar (JPEG por lista de blocos permitidos, com EXIF mínimo só para a orientação de 2 a 8; PNG por lista de blocos permitidos; arquivo ilegível recusado com 400).
  - Correção da privacidade, implementada em `df_resolve/fotos.py` (sem Pillow, sem dependência nova): JPEG mantém só APP0 JFIF, APP2 ICC, APP14 Adobe, tabelas e a imagem (copiada sem alteração, inclusive o preenchimento 0xFF dentro dos dados); descarta EXIF, XMP, MPF, IPTC, JFXX, COM e tudo depois do EOI; recria um EXIF mínimo só com a orientação de 2 a 8. PNG mantém só IHDR, PLTE, IDAT, IEND, tRNS, gAMA, cHRM, sRGB, iCCP, sBIT, bKGD e pHYs, com CRC conferido. Arquivo ilegível: 400 "Não foi possível ler a foto. Envie outra foto JPEG ou PNG.". Testes no scratchpad, com arquivos sintéticos: 31 de 31 (função por função, inclusive JPEG progressivo, APP1 antes do APP0, preenchimento 0xFF, marcadores sem tamanho e caBX no PNG) e 11 de 11 (integração com `test_client` sobre uma cópia do pacote). Flask reiniciado depois da gravação (processo iniciado 19:29:07; `fotos.py` gravado 19:25:10).
  - F1c (câmera, denúncia 45) e F1d (foto grande no detalhe) aprovados: arquivo de 3072 x 2304, JPEG completo, sem EXIF (sem GPS, fabricante, modelo e datas), sem XMP, IPTC ou MPF, nada depois do EOI; a foto aparece na posição certa.
  - Resumo do bloco F: aprovados F1 (depois das correções), F2, F3, F4, F5a (com observação) e F5c. Pendentes: F5b (NÃO TESTADO), R1 (falta de rede de verdade com o Flask desligado, mostrando "Sem conexão..." e não "Erro inesperado"; fica para o fim da bateria) e PNG pelo app (testado só no servidor). Banco comparado com a foto do início (`fase10-p3-inicio.json`): só as mudanças esperadas (user 20; denúncias 43, 44 e 45; token 52 revogado e 53 novo).
  - Commit `51ca722` (branch `fase10-admin-foto-design`, sem push): `api.js`, `Foto.js`, `fotos.py` e CLAUDE.md.
  - Bloco U (`comum_df`): U1 (sem o cartão do painel) e U2 (`exp://192.168.0.9:8081/--/admin` por "Enter URL manually" abre a lista, nenhum pedido a `/admin` no log) aprovados.
  - Bloco A (`admin_df`): A0 (Sair da `comum_df`, token 53 revogado; login da `admin_df`, token 54, único ativo), A1 (cartão do painel) e A2 (o mesmo endereço `/--/admin` abre o Painel, com 43 denúncias, 39 Pendente e 4 Em análise; prova que o bloqueio do U2 veio do `Stack.Protected`) aprovados.
  - A2, DIVERGÊNCIA: a miniatura da 45 (da `comum_df`) apareceu para a `admin_df` sem nenhum `GET /denuncias/45/foto` no log. O cache em memória do `Foto.js` é esvaziado ao trocar de token. Causa provável (lida no código do React Native; NÃO VERIFICADA no Expo Go): o cliente HTTP nativo do Android tem um cache em disco de 10 MB (`OkHttpClientProvider.kt`, pasta `http-cache`), e o servidor mandava a foto com `Cache-Control: private, max-age=86400`; a resposta baixada pela `comum_df` foi reaproveitada para a `admin_df` sem passar pela autorização do servidor. Consequências: o A4 (admin vê a foto) não foi exercitado; as fotos ficam no disco do celular até 24 h, mesmo depois do Sair e da remoção no servidor; a foto do F1b com GPS (`b04abd8c...`, baixada pela miniatura às 19:14:42) provavelmente está no cache do Expo Go do celular do usuário. Correção autorizada: `Cache-Control: no-store` no `enviar` do `fotos.py`; depois, limpar o cache do Expo Go ("Limpar cache", não "Limpar dados").
  - Correção do cache, implementada: `Cache-Control: no-store` no `enviar` do `fotos.py` (o `nosniff` continua). Teste I4 no `teste_integracao.py` (pasta `integracao-v2`): 14 de 14. Gravado às 20:15:25; Flask reiniciado às 20:16:04. L1: cache do Expo Go limpo pelo usuário ("Limpar cache", 3,89 MB para 0 B; dados do usuário caíram o mesmo valor; o token continuou salvo).
  - A4a (painel da `admin_df` com a miniatura da 45: `GET /denuncias/45/foto?v=5d8ea55c 200` no log, o pedido do admin chegando ao servidor) e A4b ("Gerenciar denúncia" da 45 com a foto grande, "Salvar status" desativado, detalhes certos; foto da memória, sem novo GET) aprovados.
  - O admin não tem PUT nem DELETE na foto de outra conta: pelo código, `enviar_foto` e `remover_foto` usam `_denuncia_do_usuario` (só a dona; 404 para os outros) e `ver_foto` usa `_denuncia_visivel` (dona ou admin). NÃO TESTADO com uma conta admin. PROPOSTA: caso I5 no `teste_integracao.py`, numa pasta nova.
  - A5 (45: Pendente para Em análise, `PATCH /admin/denuncias/45/status 200`, mensagem "Status alterado para Em análise.", selo azul) aprovado.
  - A6a (login da `comum_df`; controle do cache: novo `GET /denuncias/45/foto 200` depois da troca de conta, a foto não atravessa a troca nem pela memória nem pelo disco) e A6b (45 só para leitura: andamento com Pendente concluído e Em análise atual, foto sem botões, nota "Só é possível alterar denúncias com status Pendente.", nenhum campo ou botão de edição) aprovados.
  - A7a (45 para Resolvida, selo verde claro) e A7b (44 para Rejeitada, selo vermelho claro; a 44 não tem foto) aprovados. No A7b, o painel apareceu com o filtro Resolvida marcado: pelo código o filtro só muda com um toque; registrado como provável toque acidental ao rolar a fileira de filtros (ligado aos filtros cortados).
  - A7c (lista da `comum_df`: 3 / 1 / 1; filtros Todas 3, Pendente 1, Em análise 0, Resolvida 1, Rejeitada 1; selos certos; miniatura da 45 com novo GET depois da troca de conta) aprovado.
  - Pendentes do bloco A (para a próxima sessão): A7d (a `comum_df` abre a 44 Rejeitada; esperado o aviso "A equipe analisou e não vai atender esta denúncia." no lugar dos passos) NÃO EXECUTADO; A7e (45 Resolvida com os três passos concluídos) NÃO EXECUTADO; I5 (PROPOSTA). Depois: R1 (falta de rede de verdade), F5b, bloco V e a volta do Flask ao modo padrão.
  - Estado ao pausar (2026-11-28): banco com 37 Pendente, 4 Em análise, 1 Resolvida (45) e 1 Rejeitada (44); tokens 52 a 56 revogados e 57 (`comum_df`) ativo no Expo Go; `instance/fotos` só com a foto limpa da 45. Flask e Metro ficaram em modo rede no terminal do usuário (logs `df-fase10-servidor.log` e `df-fase10-metro.log` em `%TEMP%`).
  - Dados de teste desta bateria (só podem ser removidos com autorização do usuário): contas `admin_df` (19, admin) e `comum_df` (20); denúncias 43 (Pendente), 44 (Rejeitada) e 45 (Resolvida, com foto), todas da `comum_df`; tokens 51 a 57. Scripts e cópias de teste no scratchpad da sessão (`fase10-exif`, `integracao`, `integracao-v2`), que podem sumir.
  - Visual (bloco V), anotações da bateria (não corrigidas): engrenagem do Expo Go sobre o cabeçalho e cartões; contador "Em andamento" soma Pendente e Em análise, e a Rejeitada não entra em nenhum contador (3 / 1 / 1); faixa do painel ("43 denúncias", mas só Pendente e Em análise são somadas); subtítulo da lista igual para o admin; login e cadastro sem placeholder (a Nova denúncia tem) e com estilos diferentes (marca só no login); senha sem mostrar/esconder; filtros cortados na lista e no painel, sem indicação de rolagem (modelo possível: as opções de status do admin quebram em duas linhas); filtros rolam junto com a lista (o usuário percebeu como fixos; o código não fixa); Alert nativo do Android sem destaque no botão destrutivo e em azul (avaliar confirmação própria); aviso de câmera bloqueada sem citar a Galeria (avaliar "Abrir configurações" com `Linking.openSettings`); nota "Só é possível alterar..." soa como regra do sistema (sugestão: "Sua denúncia está em análise pela equipe e não pode mais ser alterada."); cores dos selos (Pendente amarelo, Em análise azul, Resolvida verde claro, Rejeitada vermelho claro).
  - Visual (bloco V), recorte 4:3: o `aspect: [4, 3]` fixo do `utils/foto.js` transforma uma foto em pé numa faixa deitada do meio da cena (3072 x 2304). Exemplo real: um poste de iluminação apagado, alto e estreito, seria cortado. Avaliar recorte livre ou 3:4 para fotos em pé.
  - As 4 denúncias "Em análise" (14, 20, 25 e 31) são as já registradas nas Fases 6 e 7 (alteradas por script, com autorização), e não uma mudança nova.
  - Testes manuais de 2026-12-07 (modo rede, `comum_df`, logs `df-fase10b-*` em `%TEMP%`). Atualizam as pendências registradas acima:
    - A7d (44 Rejeitada, com o aviso no lugar dos passos) aprovado: prints do usuário e `GET /denuncias/44 200` às 10:29:31.
    - A7e (45 Resolvida) aprovado: prints do usuário e `GET /denuncias/45 200` às 10:30:49, sem novo GET da foto. O terceiro passo mostra "3", e não um check (ver bloco V).
    - R1 (falta de rede com o Flask desligado) aprovado pelo relato do usuário, sem prints. O log mostra um novo início do Flask entre 10:30:49 e 10:33:19, coerente com o teste; a mensagem na tela não aparece no log.
    - F5b (com a câmera bloqueada, um novo toque em Câmera não reabre a janela de permissão do Android) aprovado pelo relato do usuário, sem prints.
    - Sair da galeria sem escolher: aprovado pelo relato do usuário, sem prints. Nenhum PUT no log além do das 11:53:59.
    - PNG pelo app: NÃO VERIFICADO. `PUT /denuncias/43/foto 200` às 11:53:59, mas o servidor gravou `d8aa7b75....jpg` (107 959 bytes, 1390 x 1042), um JPEG pelo conteúdo, sem EXIF, XMP, IPTC ou comentário. Não foi confirmado que o arquivo escolhido era PNG. A hipótese de que o recorte sempre gera JPEG não se sustenta pela leitura do `expo-image-picker` 58.0.10 (`ImagePickerModule.kt`): o recorte gera PNG quando o Android informa a origem como PNG, e JPEG quando a origem é JPEG ou o tipo é desconhecido. Causa NÃO VERIFICADA no aparelho. Pendência: repetir com um PNG confirmado (conferir a extensão e o tipo no celular antes de escolher).
    - `PATCH /denuncias/43 200` às 11:56:24: edição do usuário (um ponto final acrescentado na descrição), permitida porque a 43 está Pendente.
  - I5 (2026-12-07, `test_client` sobre uma cópia do código, do banco em uso e das fotos; Flask e Metro desligados): 26 checagens aprovadas, 0 falhas. A `admin_df` vê a foto da 43 e da 45 (GET 200), mas recebe 404 no PUT e no DELETE das duas, igual ao de um id inexistente; a tabela `denuncia` e os arquivos de foto da cópia ficaram intactos depois de cada pedido. Controle: com o mesmo JPEG sintético, a dona recebe 200 no PUT e no DELETE da 43. Os bancos de `df_resolve/instance` e as fotos reais ficaram com o mesmo SHA-256. Isto atualiza o "NÃO TESTADO com uma conta admin" registrado acima. A cópia foi apagada, com autorização do usuário.
  - Estado em 2026-12-07: `user_version` 2; 37 Pendente, 4 Em análise, 1 Resolvida (45) e 1 Rejeitada (44); a 43 agora tem foto; `instance/fotos` com 2 arquivos (43 e 45); token 57 (`comum_df`) ainda ativo. SHA256 do banco em uso: `219E94A03F6D7FF4F4B827EDBB0127B5F109663FFC3F20D8110E8D3132FA1C6B`. Em 2026-12-09, depois do VS7: `auth_token` com 60 linhas (contagem do `foto_banco.py`; as novas 58 a 60, da `admin_df`, revogadas); `denuncia` e `user` iguais aos de antes do VS7. Depois do V8: `auth_token` com 62 linhas; 57 e 61 revogados, 62 (`comum_df`) ativo no Expo Go. Depois do V3: `auth_token` com 64 linhas; 62 e 63 revogados, 64 (`comum_df`) ativo no Expo Go. Depois do V1: `auth_token` com 66 linhas; 64 e 65 revogados, 66 (`comum_df`) ativo no Expo Go. Depois do V4: `auth_token` com 68 linhas; 66 e 67 revogados, 68 (`comum_df`) ativo no Expo Go; `instance/fotos` com 2 arquivos (43, PNG neutro; 45, JPEG). Depois do V6 + E4: banco sem alteração (68 em `auth_token`, 68 ativo); permissões de câmera e localização do Expo Go de volta a "Permitir durante o uso".
  - Visual (bloco V), anotações de 2026-12-07 (não corrigidas): engrenagem flutuante, provavelmente do Expo Go (conferir no APK); os contadores da lista continuam sem a Rejeitada; na Resolvida, o último passo mostra "3" em vez de check, porque o `Andamento` (`mobile/app/(app)/denuncia/[id].js`) só põe o check nos passos anteriores ao atual.
  - Testes automatizados em `tests/` (2026-12-07 e 2026-12-08): 27 testes, todos aprovados. São 13 em `test_fotos.py` e 14 em `test_foto_api.py`. Código de produção sem alteração; bancos, fotos e código reais com o mesmo SHA-256 antes e depois.
    - Regras cobertas: I1 grava e serve sem metadados; I2 arquivo ilegível recusado e foto anterior mantida; I3 troca apaga a foto antiga; I4 sem cache; I5 admin vê, mas não troca nem remove; I6 só JPEG ou PNG pelo conteúdo; I7 limites de tamanho, em JSON; I8 nome gerado pelo servidor; I9 GET só para a dona ou admin (404 para outra conta, 401 sem login); I10 envio, troca e remoção só com Pendente (409); I11 excluir a denúncia apaga só a foto dela; I12 JSON sem caminho do disco nem nome completo do arquivo; I13 outra conta comum (404) ou sem login (401) não troca nem remove a foto.
    - Contraprova: cada teste de I1 a I13 falhou com pelo menos um defeito de propósito na regra dele.
    - Relação com os números antigos: os "31 de 31" e "11 de 11" de 2026-11-28 contavam checagens (linhas OK) de scripts do scratchpad, e não testes. As 31 da limpeza estão em 12 dos 13 testes do `test_fotos.py` (o 13º, `test_d1`, é novo e confere os próprios dados). As 11 da integração viraram I1 a I3, menos a do cadastro da conta (I0), que não foi trazida: as contas de teste são criadas direto no banco temporário.
    - Sem teste automatizado: cadastro, login, token e limites de tentativas; criação e edição de denúncias (validação de texto, categoria e localização); acesso ao painel `/admin/*` por conta comum (403) e validação do status; foto vazia ou pedido sem o campo `foto`; falha do banco durante a troca da foto; migrações e `marcar_admin.py`; app mobile.
    - 413 (2026-12-08): por HTTP real, com o servidor do Werkzeug sobre uma cópia, 10 envios de cada tamanho (5 MB + 1 byte, 6 MB + 1 byte, 8 MB e 20 MB) receberam a resposta em JSON, sem queda de conexão. Pela leitura do código, o app mostra a mensagem do servidor (alerta na Nova denúncia, aviso na seção Foto no detalhe), e o `utils/foto.js` já recusa antes do envio a foto acima de 5 MB, quando o seletor informa o tamanho. NÃO VERIFICADO: no aparelho e atrás do proxy do PythonAnywhere.
  - Bloco V (revisão visual), a partir de 2026-12-08, um item e um commit por vez. Ordem decidida pelo usuário: V10, V9 + E3, V8, V3, V1 + E1 + E2, V4, V6 + E4. V5 e V7: a decidir depois. V2 (filtros fixos): decidido não fazer.
    - V10 (último passo do Andamento na Resolvida): o `Andamento` de `mobile/app/(app)/denuncia/[id].js` mostra ✓ nos três passos quando o status é Resolvida. Antes, o terceiro mostrava "3". Export Android com 1175 módulos, sem erro. No celular (Expo Go, `comum_df`, log `df-fase10v-servidor.log`), com print do usuário e GET 200 no log: VS1 (45, Resolvida: três ✓), VS2 (43, Pendente: "1" verde, "2" e "3" brancos) e VS3 (44, Rejeitada: só o aviso, sem passos) aprovados. Em análise: NÃO VERIFICADO NO APARELHO depois da mudança, porque a `comum_df` não tem denúncia nesse status; o cálculo para ele não mudou e foi aprovado no A6b.
    - V11 (engrenagem sobre o cabeçalho): é o botão do Expo Go, confirmado no aparelho pelo rótulo "Tools". O código do app não desenha nada ali. Falta a conferência final no APK. Em 2026-12-09, a engrenagem "Tools" do Expo Go cobriu o canto direito do aviso vermelho do E3. Conferir no APK que o aviso fica inteiro.
    - Foto da #43 (base local): desde o VS4c (2026-12-09), é a imagem neutra de teste (PNG de faixas de cor). O print com dados pessoais foi apagado pelo servidor na troca e não tem cópia em backup.
    - V9 + E3, concluídos em 2026-12-09, só em `mobile/app/(app)/denuncia/[id].js`. V9: a nota da tela só para leitura tem um texto por status (`NOTAS_LEITURA`). E3: se o status mudar enquanto a pessoa remove a foto (409), a tela recarrega com o aviso, pela mesma função da troca (`recarregarAposMudancaDeStatus`). Export Android com 1175 módulos, sem erro; bateria com 27 testes, OK.
      - Aprovados no celular, com print do usuário e GET 200 no log: VS4 (45, nota da Resolvida), VS5 (44, nota da Rejeitada) e VS6 (45 com a fonte do Android em 200%: nota inteira em três linhas, ✓ dentro das bolinhas e nomes dos passos legíveis). A fonte já voltou ao normal.
      - VS7 (2026-12-09, modo rede, log `df-fase10v2-servidor.log`), aprovado em 4 itens: (1) 43 aberta na `comum_df` (print e log); (2) 43 para Em análise pelo PC com a `admin_df` (`PATCH /admin/denuncias/43/status 200`, token revogado em seguida); (3) Remover foto na tela que ficou aberta: alerta, `DELETE /denuncias/43/foto 409` e `GET /denuncias/43 200`, aviso "O status desta denúncia mudou e as alterações não foram salvas.", selo Em análise, passos ✓ 2 3, nota da Em análise, tela só para leitura e foto mantida (relato do usuário e log, sem print; arquivo da foto inalterado); (4) 43 de volta a Pendente, e reaberta editável, com foto e botões (relato e log).
      - No item 4, o bloco do item 2 rodou de novo por engano (PATCH para Em análise às 10:27:53) antes do de Pendente (10:33:17). Sem efeito no estado final.
      - Login da `admin_df` por `Read-Host -AsSecureString` e `Invoke-RestMethod` (PowerShell 5.1), sem gravar a senha em arquivo; falha mostra só o código HTTP.
      - Banco comparado com `fase10-vs7-inicio.json` (salva às 10:09:28): só os tokens 58, 59 e 60 novos, todos da `admin_df` e revogados; `denuncia` e `user` sem alteração; `user_version` e esquema iguais. Token 57 (`comum_df`) segue ativo.
    - V8 (mostrar e ocultar senha), concluído em 2026-12-09: componente `CampoSenha` em `mobile/components/ui.js`, usado nos três campos de senha (Senha do login; Senha e Confirmar senha do cadastro). Botão de texto "Mostrar"/"Ocultar" dentro da moldura, à direita, alvo de 48 dp por `minHeight` (sem `hitSlop`), rótulo acessível "Mostrar senha"/"Ocultar senha", desativado junto com o campo. A senha começa sempre oculta; no cadastro, um botão por campo, independentes (decisões A e B do usuário). O `CampoSenha` separa só `rotulo` e `ref` e repassa o resto ao `TextInput` (inclusive `autoComplete` e `textContentType`, conferidos no diff); o `secureTextEntry` vem depois do repasse e só o botão o controla. `Campo` sem alteração.
      - E1 (export Android com 1175 módulos, sem erro) e E2 (nenhuma chamada a `console`) aprovados.
      - No celular (Expo Go, modo rede, log `df-fase10v2-servidor.log`; textos de teste como `teste123` de VS8a a VS8d e senha real só no VS8e, sem print): VS8a (campo com "Mostrar", texto em pontos, teclado aberto; print e log do Sair), VS8b (Mostrar: texto legível, "Ocultar", teclado aberto, cursor no fim, sem sugestões do teclado, letra nova no fim), VS8c (Ocultar: pontos de novo e letra nova no fim; reteste com `teste123abc`), VS8d (cadastro: os dois botões independentes, nenhum pedido no log) e VS8e (login real com a senha visível: um único `POST /auth/token 200`, sem 401 nem 429) aprovados, pelo relato do usuário e pelo log.
      - VS8f (fonte do Android no máximo): "Mostrar" e "Ocultar" inteiros, espaço para o texto e cursor no fim (prints com `teste123`); com a fonte maior, Usuário e Senha ficam praticamente da mesma altura. Fonte de volta ao normal.
      - NÃO VERIFICADO: TalkBack e o preenchimento automático de senha do Android.
      - Banco comparado com `fase10-vs8-inicio.json` (salva às 10:56:16): só `auth_token`, com o 57 revogado (Sair do VS8a) e os novos 61 (VS8e, revogado no Sair do VS8f) e 62 (ativo), todos da `comum_df`; `denuncia` e `user` sem alteração; `user_version` e esquema iguais. Nenhum token nos logs `df-fase10v2-*`.
    - V3 (contadores da lista e do painel), concluído em 2026-12-09, em `mobile/app/(app)/index.js` e `mobile/app/(app)/admin/index.js`. Decisão do usuário (opção A): na lista, a frase do topo dá o total ("N denúncias registradas no DF.", com singular e a frase do zero "Você ainda não registrou denúncias.") e as três caixas, Em andamento (Pendente + Em análise), Resolvidas e Rejeitadas, somam esse total. No painel, a faixa mostra "N denúncias no DF" e os quatro status em duas linhas, com singular e plural. Frase e caixas contam todas as denúncias, nunca só as filtradas, e não aparecem nas telas de carregamento e de erro. Rótulo das caixas centralizado, com `paddingHorizontal: 6` (antes, com a fonte no máximo, "Em andamento" quebrava alinhado à esquerda; o problema já existia antes do V3, pela leitura do código).
      - E1 (export Android com 1175 módulos, sem erro, refeito depois da correção do rótulo) e E2 aprovados.
      - No celular (Expo Go, modo rede, log `df-fase10v2-servidor.log`), pelo relato do usuário e pelo log; os prints ficaram com o usuário: VS3f (lista da `admin_df`, sem denúncias: frase do zero e 0 / 0 / 0), VS3d (painel com o filtro Pendente: 43 / 37 pendentes · 4 em análise / 1 resolvida · 1 rejeitada), VS3e (faixa igual com Todas e com Rejeitada), VS3c (painel com a fonte no máximo), VS3c2 (rótulo centralizado com a fonte normal e no máximo), VS3g (Flask desligado: só a tela de erro; Tentar de novo depois de religar, `GET /denuncias/ 200` às 13:30:32), VS3h + VS3a (troca para a `comum_df`: "3 denúncias registradas no DF." e 1 / 1 / 1) e VS3b (filtro Resolvida: só a #45, frase e caixas sem mudar, nenhum pedido no log).
      - VS3g, observação NÃO EXPLICADA: com o Flask desligado, a mensagem foi "Tempo esgotado: o servidor não respondeu em 8 s.", e não "Sem conexão..." como no R1 de 2026-12-07. Pelo código (`api.js`), o tempo esgotado só aparece quando a conexão fica 8 s sem resposta nem recusa. Causa provável, NÃO VERIFICADA: o firewall do Windows descarta em silêncio os pacotes para a porta fechada.
      - Às 11:45, a 42 e a 43 foram abertas sem querer ao rolar a fileira de filtros, só com GET e sem alteração (ligado ao V1). O filtro "Resolvida (1" continua cortado à direita no painel (V1/E1).
      - Entre 13:30:32 e 15:29:24, o usuário reiniciou o Flask (um início a mais no log, sem efeito nos testes).
      - Banco comparado com `fase10-vs3-inicio.json` (salva às 11:39:17): só `auth_token`, com o 62 (`comum_df`) revogado e os novos 63 (`admin_df`, revogado) e 64 (`comum_df`, ativo); `denuncia` e `user` sem alteração; `user_version` e esquema iguais.
    - V1 + E1 + E2 (filtros e fim do painel), concluído em 2026-12-09, em `mobile/components/ui.js` e `mobile/app/(app)/admin/index.js`. V1: o `Filtro` deixou de ser uma fileira com rolagem lateral (`ScrollView horizontal`) e passou a quebrar em linhas (`flexWrap`), como os chips de categoria; os filtros continuam dentro do `ListHeaderComponent` e sobem com a lista (o V2, filtros fixos, segue descartado). E1: chips de filtro com `minHeight` 48 (eram 40), raio 24 e borda `cores.borda` (4,8:1; era `bordaSuave`); o marcado continua com fundo e borda na cor primária. E2: o painel soma `insets.bottom` ao `paddingBottom` de 24 da lista.
      - Decisão do usuário: manter os chips em linhas. Motivo: acessibilidade (todos os filtros visíveis, sem gesto de deslizar); o custo de espaço (3 linhas) foi aceito.
      - Achados resolvidos: o "Resolvida (1" cortado à direita no painel, e a #42 e a #43 abertas sem querer às 11:45 ao rolar a fileira de filtros. Causa provável desse segundo, NÃO VERIFICADA: um deslize horizontal que começava sobre o primeiro cartão não era assumido pela lista vertical, e o cartão abria ao soltar o dedo. Sem rolagem lateral, esse gesto deixou de ser necessário.
      - export (Android, 1175 módulos, sem erro) e console (nenhuma chamada; só o comentário de `contexts/sessao.js`) aprovados.
      - No celular (Expo Go, modo rede, log `df-fase10v2-servidor.log`, navegação de três botões), pelo relato do usuário e pelo log: VS1a (lista da `comum_df`: 3 linhas, todos inteiros, chips altos com borda escura, "Todas" em verde, sem deslize de lado, filtros sobem com a lista), VS1b (lista com a fonte no máximo: 3 linhas, 2 + 2 + 1), VS1c (painel da `admin_df`: Pendente marcado, 3 linhas, 2 + 2 + 1, "Resolvida (1)" completo, faixa inteira), VS1d (deslizes de lado e rolagem a partir dos filtros: nenhum `GET /admin/denuncias/<id>`), VS1e (filtro Todas, fim da lista: último cartão, a #1, inteiro acima da barra; aberto por toque, `GET /admin/denuncias/1 200`) e VS1f (painel com a fonte no máximo: 3 linhas, 1 + 2 + 2, faixa inteira; volta à `comum_df`).
      - Às 15:49:37 e 15:50:34, o app recarregou (`GET /auth/me`) logo depois das duas trocas de tamanho da fonte. Causa provável, NÃO VERIFICADA: o Android recria a tela quando a configuração muda.
      - Observação, fora do escopo: um deslize horizontal curto em cima de um cartão ainda o abre (comportamento padrão do toque no React Native, que a lista vertical não assume).
      - Banco comparado com `fase10-vs1-inicio.json` (salva às 15:40:36, com a cópia fixa do `foto_banco.py`): só `auth_token`, com o 64 (`comum_df`) revogado e os novos 65 (`admin_df`, revogado) e 66 (`comum_df`, ativo); `denuncia` e `user` sem alteração; `user_version` e esquema iguais.
    - V4 (recorte livre e foto inteira), concluído em 2026-12-09, em `mobile/utils/foto.js`, `mobile/components/Foto.js` e `mobile/app/(app)/admin/[id].js`. Decisões do usuário: recorte livre, sem `aspect`; foto inteira no detalhe, no painel e na prévia (`FotoLocal`); limite de 3:4 para fotos em pé; a miniatura pode cortar. `OPCOES` sem `aspect: [4, 3]` (no Android, o `aspect` ligava o `fixAspectRatio` do editor). `FotoDenuncia` e `FotoLocal`: moldura com `width: '100%'` e `aspectRatio` igual à proporção da foto (lida no `onLoad`; 4:3 enquanto carrega; nunca mais alta que 3:4, e fotos mais altas ficam com faixas laterais), com `resizeMode="contain"`. A prop `altura` saiu (o painel passava 240). A proporção de cada foto fica num `Map` junto com o cache em memória (mesmo limite de 20, esvaziado na troca de token), para a moldura não pular ao reabrir. A miniatura não mudou (quadrada, `cover`). Resolve a anotação do recorte 4:3.
      - Servidor sem alteração: o `fotos.py` não gira a imagem (não usa Pillow); mantém só a tag Orientation de 2 a 8 num EXIF mínimo, e quem mostra a foto aplica a rotação.
      - export (Android, 1175 módulos, sem erro), console (nenhuma chamada) e bateria de 27 testes (OK) aprovados.
      - PNG de teste gerado no PC por script do scratchpad (só `zlib`; faixas de cor, sem texto nem metadados; 900 x 1600) e passado ao celular, pasta Download, conferido como `.png`.
      - No celular (Expo Go, modo rede, log `df-fase10v2-servidor.log`), pelo relato do usuário e pelo log, sem prints da #43: VS4a (foto antiga da #43 inteira, sem deformação; na segunda abertura, a moldura abriu no tamanho certo, pelo relato do usuário), VS4b (câmera em pé: recorte livre no editor; foto inteira, em pé e na orientação certa, sem pular; `PUT /denuncias/43/foto 200`), VS4c (galeria com o PNG: inteiro, em pé, com faixas laterais; `PUT 200`), VS4d (miniatura da #43 quadrada, só o meio; a da #45 igual) e VS4e (painel da `admin_df`: #43 inteira, em pé, com faixas; #45 inteira, mais larga que alta (paisagem), na orientação certa; nenhum `PATCH`).
      - Arquivos em `instance/fotos` (script somente leitura): VS4b gravou um JPEG de 3033 x 4096 sem EXIF (os pixels já vêm em pé: o editor de recorte gira a imagem antes de gravar) e apagou o print antigo; VS4c gravou `423bad5d....png`, PNG pelos primeiros bytes, 900 x 1600, com IHDR, sRGB, sBIT, IDAT e IEND (o editor do Android salva de novo e acrescenta sRGB e sBIT, que o `fotos.py` mantém), e apagou o JPEG do VS4b, que era provisório porque tinha objetos pessoais ao fundo. Isso resolve a pendência "PNG pelo app" de 2026-12-07: com a origem PNG, o arquivo chega PNG.
      - Observação, sem mudança agora: no painel, a #43 (em pé, 3:4) ocupa mais da metade da altura da tela e empurra o "Mudar status" para baixo. Avaliar um limite menor só no painel.
      - Banco comparado com `fase10-vs4-inicio.json` (salva às 16:09:19): `denuncia` só com a 43 alterada (campo `foto`; segue Pendente); `auth_token` com o 66 (`comum_df`) revogado e os novos 67 (`admin_df`, revogado) e 68 (`comum_df`, ativo); `user` sem alteração; `user_version` e esquema iguais.
    - V6 + E4 (permissão bloqueada), concluído em 2026-12-09, em `mobile/utils/foto.js`, `mobile/utils/localizacao.js`, `mobile/components/ui.js`, `mobile/app/(app)/nova.js` e `mobile/app/(app)/denuncia/[id].js`. Textos novos (decisão do usuário): câmera bloqueada "A câmera está bloqueada para este app. Libere nas configurações ou escolha uma foto da Galeria."; localização bloqueada "A localização está bloqueada para este app. Ela é opcional, mas você pode liberar nas configurações.". Os avisos de negada, GPS desligado e tempo esgotado não mudaram. Componente novo `LinkConfiguracoes` no `ui.js` (o `Link` com "Abrir configurações", `accessibilityHint` "Abre as permissões do app nas configurações do Android" e `Linking.openSettings()` do React Native; se o Android recusar, o toque não faz nada). O `Link` ganhou a prop opcional `dica` (`accessibilityHint`). O link aparece só junto do aviso de bloqueio (decisão do usuário), pela comparação com a constante (`MENSAGENS_FOTO.cameraBloqueada`, `MENSAGENS_LOCALIZACAO.bloqueada`), sem estado novo, em 4 pontos: câmera e localização, na Nova denúncia e no detalhe. O link fica sempre ativo, inclusive durante um envio. No Expo Go, abre a página do Expo Go; no APK, abriria a do DF Resolve (NÃO VERIFICADO no APK). Resolve a anotação "aviso de câmera bloqueada sem citar a Galeria".
      - export (Android, 1175 módulos, sem erro) e console (nenhuma chamada) aprovados. Os 27 testes não foram rodados, porque o servidor não mudou (decisão do usuário).
      - No celular (Expo Go, modo rede, log `df-fase10v2-servidor.log`, conta `comum_df`), pelo relato do usuário e pelo log, sem prints: VS6a (câmera e localização do Expo Go de "Permitir durante o uso" para "Não permitir" nas configurações; o Android encerrou o app; ao reabrir, a lista já logada, sem `POST /auth/token`), VS6b (#43, Câmera: uma recusa na janela do Android e o aviso novo de bloqueio com o link; nenhum PUT), VS6c (#43, Usar minha localização: uma recusa e o aviso novo com o link, junto com o da câmera; nenhum pedido), VS6d (Nova denúncia: os dois avisos de bloqueio, cada um com o seu link, sem a janela do Android; saída sem registrar), VS6e (o link abriu a página do Expo Go nas configurações, com Permissões; ao voltar sem mudar nada, a mesma tela com o aviso, sem reinício, sem `GET /auth/me`), VS6f (as duas permissões devolvidas pelo link para "Permitir durante o uso"; a opção de localização precisa não apareceu) e VS6g (câmera abriu direto e foi fechada sem foto, sem PUT; localização obtida na Nova denúncia, removida e sem registrar, sem print).
      - VS6f, observado: ao voltar das configurações depois de dar as duas permissões, o app reiniciou (`GET /auth/me` às 18:18:41). A causa fica NÃO VERIFICADA.
      - Observação, sem mudança agora: o aviso de negada da localização ("Sem permissão de localização. Você pode registrar a denúncia sem ela.") também aparece no detalhe, onde a denúncia já foi registrada, e lá o texto não faz sentido. Fora do escopo: um atalho para o GPS desligado (outra tela do Android).
      - Banco comparado com `fase10-vs6-inicio.json` (salva às 18:04:16): nada mudou em nenhuma tabela; `user_version` e esquema iguais. O token 68 (`comum_df`) segue ativo.
    - Escala da fonte (observação do VS6, nada alterado): com a fonte em 200%, o texto do app cresceu menos que o exemplo das configurações do Android. O app não limita a escala (nenhum `maxFontSizeMultiplier` nem `allowFontScaling`), e o React Native converte o tamanho pela função do próprio Android (`PixelUtil.kt`, unidade SP). Causa provável: a escala não linear do Android 14 ou mais novo, que aumenta menos os textos maiores. NÃO VERIFICADO: a versão do Android do aparelho e a medida dos textos.
    - Altura dos campos (anotação do V8 para o V7, nada alterado; decisão do usuário em 2026-12-09: manter por agora): o campo de senha (`CampoSenha`) fica 2 a 4 dp mais alto que o `Campo` comum (visto pelo usuário no print do VS8a). Causa: o botão Mostrar/Ocultar tem `minHeight: 48` (alvo mínimo do Android, sem `hitSlop`) e a moldura soma 1 dp de borda em cima e embaixo, 50 dp no total; o `Campo` mede 2 de borda + 24 de padding + a altura da linha de 16 (46 a 48 dp pelo cálculo, NÃO MEDIDO). Proposta para o V7 (ou item próprio): padronizar os campos de uma linha em 50 dp (`minHeight: 50` no estilo `entrada` do `Campo`), conferindo a Nova denúncia e o detalhe com o teclado aberto.
    - Ordem do Bloco V concluída em 2026-12-09 (V10, V9 + E3, V8, V3, V1 + E1 + E2, V4, V6 + E4). Pendentes, a decidir pelo usuário: V5; V7 (com a altura do campo Senha, ver "Altura dos campos"); foto 3:4 alta demais no painel, avaliar um limite menor só lá (V4); aviso de negada da localização fala em "registrar" no detalhe (V6); "Tempo esgotado" em vez de "Sem conexão" com o Flask desligado, NÃO EXPLICADO (V3); botão "Filtrar ▾" como alternativa, se o espaço dos filtros em linhas incomodar (V1). V11: conferir no APK.

## Problemas conhecidos

### Antes de produção
- O limite é por IP. Usuários atrás do mesmo IP (NAT de operadora móvel, escola) dividem a cota e podem ser bloqueados juntos. Rever os valores antes do app entrar em produção.
- Não há limite por conta: um ataque distribuído em vários IPs contra uma única conta não é contido.
- Atrás de um proxy reverso, todos os usuários teriam o IP do proxy. No PythonAnywhere isso foi resolvido com `DF_RESOLVE_REAL_IP_HEADER=X-Real-IP` (Fase 9); outro proxy exige conferir qual cabeçalho ele sobrescreve.
- A web app gratuita do PythonAnywhere expira em 1 mês sem renovação ("Run until 1 month from today").
- Com vários processos, cada um tem seus contadores, o que multiplica o limite. Seria preciso um armazenamento compartilhado (Redis).
- Um app Android instalado bloqueia requisições `http://` por padrão, então a API vai precisar de HTTPS.
- Tokens vencidos e revogados ficam acumulados em `auth_token` (não há limpeza).
- Não existe "sair de todos os aparelhos" nem limite de tokens ativos por usuário.
- Logout sem rede: o token é apagado do aparelho, mas continua ativo no servidor até expirar (30 dias).
- Caso das 10:29:53 de 2026-11-06, NÃO EXPLICADO: depois de um Sair sem rede (T17), o app abriu com um token ainda salvo. Não se repetiu no T17b nem no T17r. Desde então, o `apagarToken` confere a remoção, tenta de novo e avisa se falhar; o caminho de falha desse reforço está NÃO TESTADO (não dá para provocar a falha no aparelho).
- A exclusão de denúncia é física (sem histórico nem como desfazer). Avaliar exclusão lógica.
- Configurar explicitamente o `SESSION_COOKIE_SAMESITE` (hoje vale o padrão do navegador). As rotas `PATCH` e `DELETE` também aceitam o cookie de sessão do site.
- Se a criação de uma denúncia passar dos 8 s mas o servidor gravar, o app mostra erro e um novo toque cria uma duplicata.
- A localização é dado pessoal (LGPD): rever o aviso ao usuário, o tempo de guarda e quem pode ver antes de produção.
- Num app instalado, incluir o plugin do `expo-location` no `app.json` (PROPOSTA em "Estrutura verificada").

### Demais
- 4 contas continuam com `sha256` até fazerem login. Werkzeug 3 remove o `sha256`: atualizar antes da conversão impede o login dessas contas.
- `frontend/index.html` é de uma versão antiga do backend (pede e-mail, aponta para `app.js` inexistente) e é servido em `/`.
- `frontend/js/denuncia.js` não trata 401 quando o usuário não está logado.
- O botão Sair de `frontend/js/denuncia.js` redireciona para o login sem olhar a resposta do servidor.
- Login de usuário inexistente responde mais rápido que o de usuário existente. Não é vazamento novo: o cadastro já informa "Usuário já existe".
- Dependências de 2023 com vulnerabilidades corrigidas em versões posteriores.
- Aviso do Git `unable to find all commit-graph files`: é só cache; pode ser recriado com `git commit-graph write --reachable` mediante autorização.
- App mobile, revisar na próxima atualização do SDK do Expo:
  - `npm audit` aponta 8 vulnerabilidades moderadas indiretas em ferramentas de desenvolvimento (eram 11; a causa da mudança não foi investigada). Não vão para o app. Não usar `npm audit fix`, que mudaria versões fixadas pelo SDK.
- Mensagens (pendentes; não entraram no visual da Fase 8):
  - As mensagens de erro do app usam termos técnicos ("Flask", "modo rede").
  - No `PATCH`, um título numérico (`123`) ou `null` recebe "O campo título não pode ficar vazio.", que não descreve bem o caso.
  - Na tela de detalhe, a mensagem de erro de validação continua visível depois que o campo é corrigido.
- Visual, depois da Fase 8 (PROPOSTA):
  - `android_ripple` nos elementos tocáveis (testar antes os cantos arredondados).
  - Texto de ajuda na lista vazia (o teste exige uma conta nova, sem denúncias).
  - Indicador verde no puxar para atualizar (`RefreshControl` próprio).
  - Tema escuro (o `app.json` fixa `light`; o `android.md` do Impeccable pede tema escuro de primeira classe).
  - Rótulo acessível no iOS: o `accessibilityLabelledBy` só vale no Android (o PRODUCT.md é Android).
  - Splash `#E6F4FE` do `app.json`, fora da paleta (não alterado).
  - `accessibilityState` de desativado no `Link`.
  - No detalhe, o Excluir tem o mesmo peso visual do Salvar.
- Migração 0002 (pendência): um banco criado do zero pelo `create_all` fica com `user_version` 0, e a 0001 para sem alterar nada nele. A próxima migração precisa tratar esse caso (ou a 0001 passar a só marcar a versão quando as três colunas já existirem).
- No site antigo, depois de criar uma denúncia, o log mostra dois `GET /denuncias/` seguidos (K11 e H13), e o `denuncia.js` faz só uma recarga. NÃO VERIFICADO, sem indicação de erro.
- Scripts auxiliares das subpastas `fase5` e `fase6` da pasta temporária da sessão sumiram (alteração em 2026-11-14 às 16:26:42). NÃO EXPLICADO.
- Melhoria futura (PROPOSTA, não implementada): configurar o caminho do banco por variável de ambiente. Hoje o `app.py` se liga ao `instance/denuncias.db` já na importação, e por isso os testes de API precisam importar o app de uma cópia do código. Risco a tratar: se a variável for esquecida, o teste usaria o banco real.

## Próxima etapa: apresentação (PROPOSTA)

Apresentação do projeto: 2026-11-28, às 09:00 (confirmada pelo usuário em 2026-11-16; o professor adiou a data em uma semana; era 2026-11-21).

- Renovar a web app no PythonAnywhere antes da apresentação e conferir o APK no aparelho.
- Mensagens de erro (itens em "Problemas conhecidos").
- Guia em PDF.
- Limpeza do scratchpad, dos logs de teste (inclusive `df-fase8-*`) e da pasta `df-eas-inspect`, com autorização.

## Roadmap (PROPOSTA)

Decidido: app em `mobile/` neste repositório, navegação com Expo Router, JavaScript, token opaco. A primeira versão faz cadastro, login, logout, criar, listar, ver, editar e excluir denúncias, com categoria e localização opcional por GPS (Fase 7), sem foto.

- Fase 3: esqueleto do app Expo em `mobile/` e teste de conexão com o Flask pela rede Wi-Fi, sem login. Concluída.
- Fase 4: autenticação por token para o app. Cria tabela nova: exige backup e plano antes. Proposta: token opaco aleatório, salvo como hash em `auth_token` (expiração e revogação), lido por `request_loader` do Flask-Login; rotas `/auth/token`, `/auth/token/revoke`, `/auth/me`; no app, token em `expo-secure-store` (nunca AsyncStorage). O fluxo web por cookie continua igual. Concluída.
- Fase 5: telas de cadastro, login e logout. Concluída.
- Fase 6: criar, listar, ver, editar e excluir denúncias (o `GET /denuncias/<id>` com checagem de dono entrou aqui). Concluída.
- Fase 7: novos campos. Categoria (7A e 7B) no `main`; GPS (7C) na branch `fase7c-gps`, mergeada no `main`. Concluída.
- Fase 8: visual (paleta, escala de tipo, alvos de 48 dp, selo de status, rodapé fixo) na branch `fase8-visual`. As mensagens de erro ficaram pendentes.
- Fase 9: backend no PythonAnywhere e APK pelo EAS, implementada e testada; pendentes: guia em PDF, recriar o banco do servidor em 2026-11-27 e limpeza.
- Foto nas denúncias: Fase 10 (uma por denúncia, JPEG/PNG, 5 MB, sem Pillow, em `instance/fotos/`, já coberta pelo `.gitignore`). Limite de envios por conta: em aberto.

## Decisões pendentes do usuário

1. Destino do `index.html`: ele é servido em `/` e confunde quem abre a raiz.
2. Decidido (Fase 10): o status é alterado pelo administrador, marcado por script no servidor.
3. Novos campos para versões futuras: data, região administrativa, foto (categoria e GPS entraram na Fase 7).
4. Ferramenta de migração: decidido script manual versionado (D2, Fase 7). Rever se o projeto crescer.
5. Quando atualizar dependências (não antes da apresentação de 2026-11-28). O `expo install --check` de 2026-11-16 aponta: `expo` 58.0.25, `expo-constants` 58.0.16, `expo-linking` 58.0.17, `expo-location` 58.0.22, `expo-router` 58.0.31, `expo-secure-store` 58.0.3, `expo-status-bar` 58.0.5 e `react-native-safe-area-context` 5.11.1. O aviso do Metro passou a dizer "58.0.22 → ~58.0.25" e "7 other packages"; em 2026-12-09, "58.0.22 → ~58.1.2" e "8 other packages"; na tarde de 2026-12-09, "9 other packages". Nada foi atualizado.
6. Decidido: merge da `fase7c-gps` no `main` feito em 2026-11-16.
7. Decidido: merge e push da `fase8-visual` (2026-11-16) e da `fase9-apk` (2026-11-17) no `main` feitos.