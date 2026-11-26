# Instalação, perfis, atualização e recuperação

## Instalação limpa

Use Node.js 24, disco local persistente e acesso privado ao servidor. No Windows, extraia em pasta própria e execute:

~~~powershell
npm.cmd ci
npm.cmd run build
.\INICIAR-NEXOCRM.cmd
~~~

Não instale dentro do SISLAM. O build gera downloads/nexo-crm-connector.zip. A inicialização normal cria apenas a agência administrativa e sua senha aleatória privada, sem produtos, clientes ou pedidos fictícios. Use VER-ACESSOS.cmd. Mantenha .data fora de qualquer publicação e controle de versão.

NEXO_PORT altera a porta; o padrão é 4317. O launcher identifica instalação e versão e recusa reutilizar a porta de outro aplicativo. A versão de desenvolvimento também pode executar com npm.cmd start.

## Perfis

| Perfil | Entrada e operação |
|---|---|
| Dono da plataforma | /plataforma, conta provisionada separadamente e TOTP obrigatório; planos, contratos, custos cadastrados, participação e operação |
| Agência | “Sou agência”; carteira, criação de ambientes, implantação e operação autorizada, equipe e receita do serviço |
| Dono da loja | “Sou cliente”, identificador do ambiente, e-mail e senha; loja/equipe e autorização revogável de gerenciamento |
| Funcionário | Mesma entrada da agência/loja correspondente; permissões explícitas. Consulta não autoriza administração, finanças ou reembolso |
| Consumidor | Checkout e Minha conta nativos do WooCommerce; somente suas compras |

Use Minha conta, no topo do painel, para substituir nome/e-mail inicial por dados reais. A alteração exige a senha atual e, se ativo, TOTP; encerra as outras sessões. O novo e-mail será usado no próximo login e na recuperação. A agência define o primeiro acesso do lojista ao criar o ambiente. As senhas existentes não são expostas no painel. Convites e “Esqueci minha senha” dependem de Resend configurado pelo dono da plataforma. Links expiram em 30 minutos e são de uso único. Funcionário suspenso perde sessão e login; autoria antiga é preservada. MFA permanece ativo na recuperação por e-mail.

A permissão do cliente para a agência não é substituída pela administração da plataforma. Suporte do fornecedor: pedido com justificativa, autorização do dono da loja, somente leitura, duração de até uma hora e auditoria.

## Primeiro dono da plataforma

Pare esta instância. Execute no diretório do aplicativo, informando seu próprio e-mail e nome:

~~~powershell
node --env-file-if-exists=.env scripts/platform-owner.ts SEU_EMAIL "SEU_NOME"
~~~

O comando recusa criar outro dono quando já existe e grava a senha inicial em .data/ACESSO-PLATAFORMA.txt; não imprime a senha. Entre em /plataforma e configure um aplicativo TOTP com o segredo privado mostrado. Guarde a configuração do autenticador em local privado. A conta da agência não é promovida.

Perda de senha: recuperação por e-mail, com MFA preservado. Perda do autenticador exige procedimento administrativo controlado no servidor e verificação de identidade; não existe botão público que remova MFA.

## Atualizar uma instalação existente

1. Pare apenas o Nexo desta pasta por PARAR-NEXOCRM.cmd. Preserve a pasta anterior e confira que seu processo encerrou.
2. Crie uma cópia técnica verificada usando o código anterior ou o backup automático já existente. Guarde separadamente a pasta completa anterior e os acessos, com acesso privado.
3. Substitua somente código, interface, scripts e documentação. Preserve .data, .env, master.key e DeskcommCRM-main. Não sobreponha um banco restaurado ao ativo.
4. Execute npm.cmd ci, typecheck, testes e build na cópia de trabalho.
5. Inicie a versão nova. Se detectar migrações pendentes em bancos atuais, a inicialização cria snapshots de TODOS os bancos e master.key, confere hashes/integridade e só depois aplica novas migrações. .data/PRE-MIGRATION-BACKUP.json registra a confirmação. Uma chave ou banco ausente interrompe a operação, sem recriação silenciosa.
6. Confira login de cada perfil, permissões, contagens e conexões. Não reative filas incertas sem conferir o provedor.

Novas migrações: plataforma 004–010; cliente 008–024. As migrações anteriores foram preservadas. Uma migração falha é transacional por arquivo, mas não existe rollback automático do conjunto de bancos. Para retorno de versão, use a cópia completa anterior com seus bancos correspondentes, após interromper novos efeitos externos.

## Backups e retenção

O servidor cria backup local quando necessário ao iniciar e verifica a cada hora; intervalo alvo de 24 horas. Com o notebook desligado, nada é executado. Inclui bancos e master.key; cópias locais são privadas e não são criptografadas como arquivo. Configure retenção no acesso da plataforma (mínimo três cópias verificadas); sem escolha explícita nenhuma cópia antiga é apagada.

Com servidor parado:

~~~powershell
node --env-file-if-exists=.env scripts/backup.ts create
node --env-file-if-exists=.env scripts/backup.ts verify UUID_DO_BACKUP
node --env-file-if-exists=.env scripts/backup.ts restore UUID_DO_BACKUP
~~~

CRIAR-BACKUP.cmd usa o mesmo procedimento e exige o servidor parado. A API de backup da plataforma pode trabalhar com o processo ativo de forma coordenada. “restore” cria outra pasta em .data/restores/UUID; não substitui a instalação atual.

Backup externo: configure endpoint HTTPS S3 compatível, região, bucket privado, prefixo e credenciais no acesso da plataforma. Permissões necessárias no prefixo: PutObject, GetObject e, se houver versionamento, GetObjectVersion. Não conceda acesso público. O bucket deve existir; o Nexo não o cria. Endpoint deve aceitar acesso por caminho (bucket/key), sem redirecionamento de região.

O arquivo é cifrado com AES-256-GCM, chave de recuperação aleatória e formato próprio NEXOBAK1. O upload usa chave de objeto única e confirmação por nova leitura, hash e tamanho; sucesso só é registrado depois da verificação e da recuperação local de integridade. Guarde .data/backup-recovery.key OFFLINE, separada dos arquivos .nexobak. Sem essa chave não é possível recuperar o arquivo. master.key não substitui essa chave externa.

Configure versionamento, retenção/lifecycle e proteção Object Lock no provedor, conforme sua política. O Nexo não torna o bucket imutável nem remove objetos remotos. Um timeout de upload pode deixar um objeto não confirmado; novas tentativas usam outro nome e não apagam o anterior. Verifique objetos e espaço. Arquivos locais cifrados também requerem política de armazenamento.

## Recuperação após perda do servidor

1. Reinstale o código compatível e Node 24 em servidor separado. Não inicie o serviço ainda.
2. Recupere backup local íntegro, ou um .nexobak e a backup-recovery.key guardada offline.
3. Para o externo, execute sem depender de um banco ativo:
~~~powershell
node --env-file-if-exists=.env scripts/backup.ts unseal CAMINHO_DO_ARQUIVO.nexobak CAMINHO_DA_CHAVE
~~~
4. O comando autentica o arquivo, verifica o manifesto, hashes e SQLite, e produz uma pasta isolada de restauração. Ela tem sessões, credenciais externas, suporte temporário e filas desativados. Acompanhamentos ficam interrompidos; jornadas ficam pausadas. Dados e autoria são preservados.
5. Aponte NEXO_DATA_DIR para a pasta restaurada, em disco persistente. Preserve master.key dessa cópia. Inicie somente uma instância.
6. Confira login, ambiente e dados; recadastre credenciais no painel; confira resultados incertos nos provedores. Decida explicitamente quais jornadas voltarão a operar. Não retome cobranças/mensagens como se nenhum efeito externo tivesse ocorrido.
7. Execute um novo backup e confira sua recuperação. Registre duração e perda de dados observada.

Meta operacional inicial: uma cópia a cada 24 horas com servidor ativo. Isso não garante RPO de 24 horas se houver falha no destino. RPO/RTO contratuais dependem de monitoramento e ensaio de recuperação na hospedagem escolhida; não foram medidos em infraestrutura real.

O backup Nexo não inclui WordPress, mídia da loja, plugins, banco MySQL da loja, .env nem arquivos privados de acessos. Configure e ensaie o backup independente da hospedagem WordPress.

## Logs e monitoramento

/api/health informa versão e identificação da instalação. /api/ready consulta o banco administrativo. A plataforma mostra tempo ativo, estados de filas, bancos inacessíveis e últimos backups.

NEXO_LOG_REQUESTS=true habilita logs JSON de ID da requisição, método, estado e duração; não inclui URL, query, corpo, tokens ou conteúdo dos clientes. Logs de erro interno usam ID e tipo. No Windows consulte .data/server.log e server-error.log; na hospedagem configure rotação/retenção.

Um webhook HTTPS privado de alertas pode ser configurado pela plataforma. O Nexo envia aviso técnico de falha de backup e detecta envios incertos/bancos inacessíveis, limitado por tipo. Não envia dados de clientes. Teste o destino pelo botão explícito. Queda total do processo/servidor exige monitor externo consultando /api/ready; o processo desligado não consegue emitir seu próprio alerta.

## Implantação hospedada

Templates em deploy/nexocrm.service e deploy/Caddyfile. Modelo: uma VM persistente, Node 24, um processo, disco local, usuário de serviço e proxy HTTPS no mesmo servidor. Código em /opt/nexocrm e dados em /var/lib/nexocrm. Configure o arquivo de ambiente privado fora do código.

Use NEXO_HOSTED=true, NEXO_PUBLIC_URL=https://SEU_DOMINIO, NEXO_DATA_DIR e NODE_ENV=production. Não abra 4317 na internet: exponha somente o proxy 80/443, com TLS e certificado válidos. Instale Caddy/systemd conforme a distribuição e ajuste os caminhos antes de habilitar o serviço. Configure monitor externo e rotação de logs.

Os templates não foram instalados neste notebook e não equivalem a uma implantação homologada. Não foi comprado servidor, registrado domínio nem alterado DNS. Não use plataforma de funções com disco efêmero para hospedar estes bancos.
