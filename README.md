# NexoCRM 0.2.0

CRM, operação WooCommerce, atendimento WhatsApp e jornadas comerciais. Aplicativo independente do SISLAM. Runtime: Node.js 24 e SQLite, com um banco físico por cliente e banco administrativo separado. Sem Docker e sem Supabase nesta entrega.

Esta versão contém implementações dos conectores, testes locais e contratos PHP. Não houve autenticação em contas externas nem operação de loja real. A aprovação local não substitui a homologação descrita em [HOMOLOGACAO.md](docs/HOMOLOGACAO.md).

## Começar no Windows

1. Extraia o pacote em uma pasta própria em Documentos. Instale Node.js 24.
2. Abra um terminal nessa pasta e execute `npm ci` (use npm.cmd no PowerShell) e `npm run build`.
3. Copie .env.example para .env se precisar mudar a porta. Não copie segredos de outros sistemas.
4. Execute INICIAR-NEXOCRM.cmd. O padrão é http://localhost:4317. O servidor escuta somente em 127.0.0.1.
5. Abra VER-ACESSOS.cmd para consultar o acesso privado gerado no notebook. Não existe senha pública fixa e nenhum cliente de exemplo é criado.
6. Entre como agência e cadastre o primeiro negócio, seu identificador e o acesso do lojista. O lojista entra em “Sou cliente”, com o identificador do próprio ambiente.
7. Configure WordPress e os serviços desejados pelo painel; veja [INTEGRACOES.md](docs/INTEGRACOES.md).

O dono da plataforma tem login separado em /plataforma. Seu primeiro acesso exige provisionamento privado no servidor e autenticador; veja [OPERACAO.md](docs/OPERACAO.md). O consumidor usa Minha conta e o checkout da própria loja WooCommerce.

## Operação entregue

- Carteira da agência; equipes e permissões; suspensão com revogação de sessões; convites e recuperação por e-mail; TOTP.
- Contatos, responsáveis, segmentos, próximos contatos, oportunidades, tarefas, agenda, conhecimento e agentes por ambiente.
- Ficha comercial com pedidos WooCommerce, conflitos de cadastro, vínculo explícito com oportunidade e revisão de duplicados.
- Catálogo simples/variável, categorias, atributos, preços e promoções, imagens, CSV com prévia/erros, ajustes e alertas de estoque.
- Pedido manual com preços da loja; entrega/retirada/rastreio separados do pagamento; notas; cancelamento não pago e devolução por item.
- Modelos de loja, seções, identidade visual, mídia, rascunho, prévia, publicação e recuperação; páginas/postagens e configuração de gateways, frete e notificações pelo plugin.
- WhatsApp Cloud oficial com webhook assinado, identidades revisadas, fila, mídias, estados de entrega, responsáveis, notas e atendimento assistido.
- Jornadas persistentes de carrinho identificado, pedido/pagamento, pós-venda, cancelamento, reembolso, entrega e reativação, com consentimento e condições de saída.
- IA generativa e transcrição configuráveis, orçamento e conferência de custos; guia local claramente identificado quando não há chave.
- Assinatura Stripe, recebimentos reconciliados e participação configurável por cliente/período. Vendas da loja, atribuição operacional e receita do serviço são relatórios distintos.
- Exportação funcional; backup local verificado; backup externo S3 cifrado; retenção e restauração isolada com integrações pausadas; monitoramento e alertas.

Listas operacionais são paginadas. Veja a [matriz de aceite](MATRIZ-ACEITE.md), [estado](STATUS-IMPLEMENTACAO.md), [arquitetura e limites](docs/ARQUITETURA.md) e [evidências](docs/VERIFICACAO.md).

## Atualizar e recuperar

Preserve .data, .env, acessos e a chave master.key. Pare apenas esta instância antes de atualizar. Uma instalação com migrações pendentes gera e verifica backup ANTES de migrar. Não apague bancos para corrigir acesso. Procedimentos completos em [OPERACAO.md](docs/OPERACAO.md).

O material DeskcommCRM fornecido permanece preservado na instalação anterior, sem execução automática. Apenas contatos têm conector de importação com cursor. Não se declara integração de conversas, agentes ou pedidos do outro aplicativo.

## Galeria de modelos de loja

Minha loja oferece os modelos Essência (moda), Vitalis (aparelhos hospitalares) e Forja (ferramentas). Prévias completas no computador/celular e escolha auditada por cliente, mesmo antes de conectar WordPress. Produtos e preços das prévias são ilustrativos; publicação usa catálogo e checkout reais do WooCommerce. Veja [MODELOS-DE-LOJA.md](docs/MODELOS-DE-LOJA.md).

## Verificar o código

~~~powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
php tests/plugin-contract.php
php tests/store-plugin-contract.php
php tests/events-plugin-contract.php
~~~

Edge instalado é necessário para os testes de navegador. PHP 8.1+ é necessário para verificar o plugin; ele executa na hospedagem WordPress, não no servidor Node. Testes criam fixtures somente em diretórios temporários. O pacote limpo não inclui .env, .data, senhas, node_modules, bancos nem backups.
