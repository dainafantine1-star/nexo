=== NexoCRM Connector ===
Contributors: nexocrm
Tags: woocommerce, crm, agency
Requires at least: 6.5
Requires PHP: 8.1
Stable tag: 1.2.0
License: GPLv2 or later

Integra WordPress e WooCommerce com o NexoCRM.

== Instalação ==
1. Instale este ZIP no WordPress e ative.
2. Abra Configurações > NexoCRM e habilite conexão e comércio.
3. Use um usuário dedicado com papel Gerente da loja e crie uma Senha de aplicação no perfil.
4. No cliente correto do NexoCRM, abra WordPress e informe HTTPS, usuário, senha de aplicação e identificador mostrado pelo plugin.
5. Conecte e sincronize. Nenhum dado fictício é criado.

== Recursos ==
Produtos simples e variáveis, preços, estoque, imagens, atributos, pedidos, entrega, notas, reembolsos pelo gateway, conteúdo por API quando autorizado. As validações e regras comerciais são as do WooCommerce. Compatível com armazenamento HPOS por usar os controladores REST oficiais.

O NexoCRM consulta a loja via HTTPS; não é necessário abrir acesso público ao notebook para sincronizar. A sincronização automática exige que o NexoCRM esteja ligado.

Operações de escrita exigem chave única; repetições com a mesma chave retornam o resultado anterior. Edições de produtos e pedidos verificam a versão consultada. Operações com resultado incerto devem ser conferidas antes de nova tentativa. A tabela de operações guarda os resultados para auditoria e pode conter dados de clientes; mantenha acesso ao banco restrito.

Desative a conexão e revogue a Senha de aplicação para retirar acesso. O plugin não instala gateways nem realiza conciliação bancária. Reembolsos automáticos dependem do gateway instalado na loja. Controle de hospedagem, atualizações e backup do WordPress não estão nesta versão do conector.

Implantação, configurações de gateway/frete e publicação exigem administrador dedicado autorizado. Conteúdo exige habilitar o módulo no plugin. O log incremental registra IDs; carrinhos são coletados somente de conta autenticada com preferência explícita em Minha conta. O tema precisa preservar os hooks nativos. Backup Nexo não inclui o banco/arquivos desta loja.

== Novidades 1.2.0 ==
Modelos Essência (moda), Vitalis (aparelhos hospitalares) e Forja (ferramentas), com identidade, busca e catálogo responsivo. A loja publicada usa somente os dados reais do WooCommerce. Produtos ilustrativos da galeria Nexo não são importados.
