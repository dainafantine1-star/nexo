# Login na publicação online

Em 26/11/2026, a página https://nexo-two-inky.vercel.app respondeu HTTP 200, mas GET /api/login e GET /api/ready responderam HTTP 404 text/plain: The page could not be found. O servidor local respondeu ready em /api/ready. Isso identifica uma fronteira rompida entre a interface publicada e a API. O login nessa URL ainda não foi corrigido pela simples melhoria da mensagem de erro.

Esta versão executa server/server.ts em Node.js 24, acessa arquivos SQLite por cliente e mantém tarefas periódicas em um processo persistente. npm run build gera a interface e o pacote do plugin; não cria uma função serverless de login. Publicar apenas dist/public apresenta o formulário e as prévias, mas não executa a API nem cria um banco online.

O banco e os acessos do notebook não foram publicados no GitHub. Cadastrar as mesmas credenciais na página remota não cria usuários online. Nunca copiar .data, .env ou arquivos de acesso para GitHub ou diretório público. Uma eventual transferência exige backup cifrado por canal privado e procedimento de restauração validado.

Opção com a arquitetura atual: publicar o aplicativo completo em um servidor Node.js 24 com disco privado persistente. Usar deploy/nexocrm.service, deploy/Caddyfile e deploy/environment.example; configurar domínio HTTPS e NEXO_PUBLIC_URL; manter a API e a interface na mesma origem; preservar chave e bancos; verificar /api/ready, criação privada do administrador, autorização e isolamento. Não foi contratado nem provisionado servidor.

Opção mantendo a execução na Vercel: adaptar a API ao runtime da hospedagem, usar banco externo persistente (por exemplo PostgreSQL/Supabase), converter as operações síncronas SQLite, isolamento e migrações e mover filas/tarefas periódicas para mecanismos duráveis. Não basta inserir uma chave Supabase ou fazer rewrite para arquivos da interface. A migração não foi executada.

Correção da interface: respostas em texto/HTML ou JSON inválido passam a gerar uma mensagem clara, sem mostrar o corpo bruto da hospedagem nem tratar a resposta como sucesso. O JSON de erros de autenticação continua preservado.
