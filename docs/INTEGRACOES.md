# Configurar serviços e operar os módulos

Nenhuma chave precisa ser enviada no chat. Cadastre credenciais nos campos privados do painel, dentro do ambiente correto. As configurações salvas não são devolvidas em campos de leitura. Faça primeiro a homologação controlada descrita em HOMOLOGACAO.md.

## WordPress/WooCommerce

1. Disponibilize um WordPress HTTPS próprio com WooCommerce ativo. O Nexo prepara/configura a loja existente; não cria conta de hospedagem nem instala o WordPress remotamente sem acesso.
2. Instale downloads/nexo-crm-connector.zip em Plugins → Adicionar → Enviar e ative.
3. Em Configurações → NexoCRM habilite conexão e comércio. Habilite conteúdo para editar páginas, posts e categorias pelo CRM. Copie o identificador exclusivo do site.
4. Crie um usuário dedicado: gerente de loja para comércio; administrador dedicado autorizado para implantação, configuração de gateways/frete e conteúdo administrativo. Crie uma Senha de aplicação no perfil desse usuário, exclusiva do Nexo.
5. No ambiente do cliente → WordPress, informe HTTPS, identificador, usuário e senha de aplicação. “Verificar e conectar” confere a identidade; o mesmo site não pode pertencer a dois clientes do Nexo.
6. Sincronize. A primeira carga cria o espelhamento; as seguintes usam o log incremental quando suportado pelo plugin. O servidor tenta a cada dois minutos. Erros preservam a última carga completa e o cursor, sem fingir atualização.
7. Para revogar, desconecte no Nexo e revogue a senha de aplicação no WordPress. O dono também pode desabilitar a conexão no plugin.

Não use uma senha de login pessoal no campo de aplicação. Proxies/firewalls devem preservar Authorization, If-Match e Idempotency-Key. Respostas precisam ser JSON, sem redirecionamentos de domínio ou autenticação extra de página. Habilite os links permanentes/REST na hospedagem.

### Implantação e conteúdo

Em Minha loja escolha Vitrine ou Catálogo, nome, cor, logotipo/banner e seções. Envie imagens e use o ID retornado. Salve rascunho, confira a prévia em celular/computador e confirme a publicação. O plugin prepara páginas nativas de loja, carrinho, checkout e Minha conta que estiverem ausentes, preservando as existentes, e define uma nova página inicial gerenciada. “Recuperar versão anterior” recupera identidade/página inicial; não restaura banco, catálogo ou pagamentos.

Em Páginas e publicações, consulte/edite páginas, posts, categorias, etiquetas e mídia. Conteúdo HTML continua sujeito às permissões e sanitização do WordPress. A lixeira preserva o recurso. Publicação agendada usa o horário do site e depende do agendamento nativo WordPress.

Configure pagamentos, zonas/métodos de entrega e retirada e notificações pelos botões de Minha loja. Gateways são os instalados na loja: campos específicos dependem do plugin do gateway. Segredos aparecem vazios com indicação de configuração; campo vazio preserva valor existente. Credenciais/métodos podem exigir ativação ou cadastro no próprio gateway. Dados empresariais exibidos no modelo não substituem os dados fiscais/cadastrais exigidos pelos serviços.

O checklist informa HTTPS, páginas, meios de pagamento e zonas. Domínio da loja: configure DNS e certificado na hospedagem, depois use a origem HTTPS definitiva no conector. Alterar a URL não transfere hospedagem. Atualização de plugins/temas e backup da hospedagem continuam externos ao conector.

### Comércio

Produtos e estoque: simples/variável, categorias, atributos, imagens, preços regulares/promocionais, disponibilidade e paginação. Categorias são criadas/editadas/associadas pelo painel. Variações possuem revisão própria. CSV exportado da planilha tem prévia e validação antes de gravar; tipos simple, variable e variation. SKU identifica atualização; variação precisa do SKU do pai. Lotes têm relatório por linha e execução em grupos. Em resultado incerto, confira a loja antes de outra tentativa.

Ajustes de estoque exigem quantidade, motivo e revisão. Alertas oficiais consultam o endpoint de análises WooCommerce, incluindo variações. Movimentos registram mudanças observadas na sincronização e ajustes explícitos; não constituem auditoria integral de todas as alterações históricas de plugins externos.

Novo pedido manual exige comprador e produtos/quantidades; preço e estoque são obtidos na loja. O pedido fica pendente. Separação, entrega/retirada, transportadora e rastreio são informações operacionais separadas do pagamento. Notas externas/internas de pedidos seguem a API WooCommerce.

Cancele somente pedido não pago pela ação própria. Para pedido pago, use devolução por item, confira quantidade e valor calculados e confirme reembolso/reposição. O gateway pode recusar reembolso automático. O Nexo não informa sucesso financeiro antes da resposta do WooCommerce; aceite HTTP também pode representar processamento pendente no gateway.

Em WordPress → Consultar operações pendentes, reconcilie a chave original depois de timeout. Uma operação incerta não deve ser repetida com chave nova. Conferência no WordPress/gateway pode continuar necessária.

### Comprador e oportunidade

Pedidos sincronizados aparecem na ficha do contato por vínculo de fonte, inclusive fora da primeira página da lista. Nome/e-mail/telefone remotos atualizam somente campos locais intactos; conflitos exigem revisão. Compras sem conta ficam identificadas por pedido. Não há fusão automática por telefone/e-mail.

Vincule a oportunidade correta no pedido. Só ela acompanha o pagamento. Reembolso parcial sinaliza revisão; integral/cancelamento só reverte etapa automática intacta. Revisar duplicados registra decisão e permite associação explícita de pedido sem fundir pessoas automaticamente.

## Google Agenda

Crie um projeto próprio no Google Cloud, habilite Calendar API e um cliente OAuth Web. Cadastre exatamente a URI exibida em Integrações: localmente http://localhost:PORTA/api/google/callback; hospedado, a origem HTTPS configurada em NEXO_PUBLIC_URL com /api/google/callback.

Salve Client ID/Secret, autorize a conta e escolha agenda com escrita. Use Sincronizar agora. Não há sincronização automática de eventos nem envio de convites. Janela: 90 dias passados/180 futuros, até 5000 eventos. Eventos importados são editados no Google.

A conexão usa PKCE, state de uso único e controle de versão; revogação/suspensão é revalidada após esperas. Alteração com resultado incerto é consultada pelo identificador estável. Se ainda não houver comprovação, confira na conta e agenda corretas e registre a conferência no painel antes de liberar tentativa. Não se desfaz efeito remoto apenas ao limpar a marcação.

## WhatsApp Cloud oficial

Crie/configure aplicativo Meta e conta empresarial, número autorizado e token com permissões necessárias. Em WhatsApp do ambiente informe Phone Number ID, WABA ID, token, App Secret e seu Verify Token privado. A versão Graph é configurável.

No aplicativo Meta cadastre o callback HTTPS_ORIGEM_NEXO/api/webhooks/whatsapp, o mesmo Verify Token e a assinatura dos eventos de mensagens/status. Conclua também a assinatura do aplicativo à WABA conforme o painel Meta. O endpoint precisa ser HTTPS público; localhost não recebe webhooks da internet.

Recebimento cria conversa ligada à identidade do remetente, sem fundir por número/e-mail com cadastro WooCommerce. Administrador usa Atendimento → Revisar contato e pedido para associar o comprador correto e, opcionalmente, um pedido que já pertence a ele. Registre motivo e confirme. Envios incertos precisam de conferência antes de mover a identidade. A associação preserva descadastro e não presume novo consentimento.

Atendimento permite transferência por UUID de usuário, filas, notas internas, textos, templates aprovados e arquivos suportados até 5 MB. Registre preferência explícita para mensagens de automação. Responder SAIR/STOP cancela filas elegíveis. Textos livres exigem janela de atendimento; fora dela use template aprovado.

“Na fila”, “aceito”, “enviado”, “entregue”, “lido”, “falhou” e “incerto” são estados distintos. Aceito não comprova entrega. Limite do provedor gera tentativas limitadas; timeout fica incerto, sem reenvio automático. Desconectar cancela pendências e exige nova verificação para conectar. Não há QR Code, emulação do aplicativo ou envio local apresentado como WhatsApp.

## Jornadas e atribuição

Cadastre template aprovado, idioma, gatilho, prazo, segmento e limites. Jornadas iniciam pausadas e exigem ativação. Para reativação, configure dias sem compra. Compra/resposta/descadastro cancelam ações segundo as condições; pausa e mudança de versão impedem novas execuções antigas.

Carrinho identificado depende de conta autenticada na loja e preferência explícita em Minha conta. O plugin registra a composição e o consentimento; mudança/limpeza/descadastro invalida lembretes antigos. Tema que remove o hook de Minha conta ou loja headless precisa adaptar e homologar a coleta; não há identificação presumida de visitantes sem conta. A identidade WooCommerce e a identidade WhatsApp precisam de associação revisada para enviar ao comprador correto.

Atribuição das automações fica em Financeiro e relatórios. Janela zero desativa. Após configurar horas, novos pagamentos podem ter vínculo com a última mensagem entregue/lida antes da compra no mesmo contato. Reembolsos são apresentados separadamente. Isso é correlação operacional, sem afirmar causalidade.

## IA e transcrição

Cadastre artigos e orientações dos agentes no ambiente. Sem chave/modelo, o painel informa “consulta local”; isso não é modelo generativo nem fine-tuning. Para resposta generativa, configure chave OpenRouter e um identificador de modelo disponível na sua conta. Para áudio, configure também modelo de transcrição compatível.

Os registros/artigos selecionados e a pergunta são enviados ao provedor conforme a função utilizada. Dados comerciais são atualizados pelo conector antes de perguntas factuais sobre preço, estoque e pedido; erro impede resposta baseada na consulta desatualizada. Rascunho no atendimento exige revisão humana e envio confirmado. Transcrição fica registrada na mensagem e não repete a mesma chamada concluída.

Configure limite diário, tokens, orçamento USD e reserva por chamada. Custo desconhecido não equivale a zero; consulte a geração ou registre a conferência real no provedor com motivo. Para teto financeiro mais forte, configure limite na chave do provedor. Não há agente autônomo alterando descontos, pedidos ou reembolsos.

## E-mail e cobrança do serviço

Na plataforma, configure Resend com remetente/domínio verificado. Convites e recuperação usam links privados de uso único. O recebimento pelo serviço de e-mail não prova chegada à caixa de entrada; homologue spam, expiração e remetente.

Configure Stripe inicialmente em TESTE: chave sk_test e segredo do webhook, com endpoint HTTPS_ORIGEM_NEXO/api/webhooks/stripe. Cadastre os eventos invoice.* e customer.subscription.* necessários; o handler consulta a entidade canônica na API e deduplica eventos assinados. O contrato usa Stripe-Version 2026-11-18.endive. Configure o portal do cliente na conta Stripe para as opções permitidas de pagamento e cancelamento.

Cadastre plano/contrato/mensalidade/moeda e regra de participação por cliente e data. Não existe percentual ou mensalidade final predefinida. Em Assinatura do serviço, gerar link é diferente de receber pagamento. Plataforma pode reconciliar; fatura aberta preserva seu valor devido, mas não gera recebimento.

Produção exige decisão explícita, chaves live correspondentes e NEXO_ENABLE_LIVE_BILLING=true no servidor. Não habilitado automaticamente. Participação é cálculo contábil sobre recebimento confirmado, com regra do período; não é split/repasse bancário automático. Custos cadastrados não incluem automaticamente todas as tarifas/impostos; o painel não promete lucro.

## Backup externo e alertas

Configure no acesso da plataforma, conforme OPERACAO.md. Não envie chaves por mensagens. Teste o destino de alertas e ensaie recuperação externa com a chave offline. Backup do Nexo e backup da loja WordPress são obrigações operacionais distintas.
