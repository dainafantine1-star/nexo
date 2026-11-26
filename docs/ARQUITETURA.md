# Arquitetura e decisões — 0.2.0

## Fontes e identidade

| Entidade | Fonte e vínculo |
|---|---|
| Usuário da plataforma, agência e lojista | Nexo, com escopo validado pela sessão; funcionário usa UUID e permissões atuais |
| Consumidor | Conta nativa WooCommerce e Minha conta; nenhuma sessão de consumidor concede acesso ao CRM |
| Produto, variação, categoria, preço, estoque | WooCommerce; Nexo mantém espelhamento e envia operações autorizadas |
| Pedido e pagamento | WooCommerce/gateway; alteração manual de entrega não comprova pagamento |
| Comprador com conta | site_id + customer_id; nome/e-mail/telefone seguem precedência por campo |
| Compra sem conta | site_id + order_id; associação manual auditada, sem mesclar por telefone/e-mail |
| Oportunidade | Nexo; vínculo explícito único com pedido e comprador |
| Conversa WhatsApp | Identificador Meta/BSUID ou telefone do próprio número conectado; associação revisada pelo operador |
| Nota interna, tarefa e conhecimento | Nexo; nota interna nunca é mensagem externa |
| Carrinho | Cliente autenticado WooCommerce com preferência explícita; visitantes anônimos não são identificados |
| Assinatura do serviço | Stripe; recebimento confirmado e regra de participação versionada no Nexo |

SQLite em .data/agency.sqlite guarda identidade/escopos/contratos. .data/clients/UUID.sqlite guarda dados de cada cliente. Segredos são cifrados com master.key da instalação; permissões de disco continuam necessárias. O dono da plataforma não recebe sessão de lojista por ser administrador: suporte precisa de consentimento temporário e é somente leitura.

## Consistência

Operações externas usam uma intenção/chave persistente por ambiente, recurso, site e conteúdo. Uma resposta perdida fica incerta. O operador consulta a chave original; repetir com chave nova sem conferência pode duplicar efeitos. Google usa identificadores estáveis e propriedades privadas para conferir a operação. WhatsApp não promete exatamente uma entrega em uma falha de rede: o envio incerto exige revisão e não é repetido automaticamente.

If-Match recusa edição de versão antiga. O plugin serializa escritas do conector; alterações simultâneas feitas diretamente por outro plugin/administrador continuam sujeitas ao comportamento nativo do WordPress. Publicação usa trava própria, prepara páginas antes de mudar opções e tenta compensar falhas parciais; páginas preparadas podem permanecer sem vínculo.

Somente a oportunidade vinculada acompanha o pagamento. Pagamento registrado conclui a etapa; reembolso parcial sinaliza revisão. Cancelamento/reembolso integral recupera a etapa anterior apenas quando o registro ainda corresponde à alteração automática. Edição humana posterior impede reversão automática, inclusive no mesmo milissegundo. Vínculos antigos sem a nova impressão do registro exigem revisão conservadora.

Cadastro remoto só substitui campo local intacto desde a última origem remota. Observações/etiquetas locais são mantidas; divergências ficam para decisão auditada. Sincronização repetida não duplica pedidos ou pessoas por identificador da fonte.

## Filas e custos

Filas ficam nos bancos, com tentativas limitadas, condições de saída e recuperação após reinício. Pagamento, resposta, descadastro e versão/pausa da jornada são reavaliados antes de novos envios. Consentimento positivo não é presumido ao associar identidades. O atendimento com IA prepara rascunhos para revisão humana; não há resposta autônoma ou reembolso decidido por um modelo.

OpenRouter retorna custo em USD. Zero informado é diferente de custo ausente. Uma chamada com custo desconhecido bloqueia novas reservas quando há orçamento monetário. A reserva local não garante teto de cobrança de uma chamada; configure limite da chave no provedor. Conferência manual guarda motivo e fonte do custo.

A atribuição padrão está desativada (janela zero). Ao configurar uma janela, novos pagamentos podem se relacionar à última mensagem de automação entregue/lida antes da compra, no mesmo contato. Não mede causalidade nem lucro. Receita da assinatura e participação calculada não representam transferência bancária efetuada.

## Capacidade e limites explícitos

- Uma instância/processo Node ativo por diretório de dados; trava impede segunda instância. Não usar cluster, réplicas, disco efêmero ou compartilhamento de SQLite por rede.
- Listas em páginas de 25/50, até 100 por requisição. Consultas IA selecionam até 20 registros por categoria no banco, mais artigos relevantes; não representam análise integral de todos os registros.
- Carga inicial/incremental: até 200 páginas de 100 eventos/entidades por recurso e 50 MB por rodada; excedentes geram erro explícito. A carga inicial pode demorar. Cache/cursor anterior são mantidos na falha.
- Importação CSV: até 1000 linhas/2 MB por arquivo, execução em grupos de 20; dividir arquivos maiores. Variações usam SKU dentro do produto pai.
- Imagem/mídia: até 5 MB. Os tipos efetivamente aceitos dependem do WordPress/provedor. O estoque baixo oficial é consultado no endpoint de análises WooCommerce; filtro rápido do cache usa limite do produto ou cinco unidades.
- Google: sincronização manual, janela de 90 dias passados/180 futuros e até 5000 eventos por rodada. Não envia convites. Reserva pública e gravação Google não formam transação distribuída.
- Backup externo: formato próprio NEXOBAK1, até 2 GB descompactados/256 MB cifrados por transferência. Acima disso é necessário adaptar transferência por streaming e dimensionar a estratégia.
- Não houve ensaio de carga, disponibilidade, teste de penetração independente ou homologação em hospedagem. Validar capacidade com a carteira e o servidor escolhidos antes de comercializar.

Manutenção de plugins/temas, atualização do WordPress, restauração/backup da hospedagem, registro de domínio e emissão fiscal não são executados por este conector. Não há repasse bancário automático da participação nem conciliação de saldo de todos os gateways da loja. Esses limites não são resolvidos apenas com uma chave API.

## Código original

DeskcommCRM-main é material preservado, sem runtime concorrente iniciado. Importação opcional de contatos por cursor requer instalação original já operante, organização e token de leitura. Não há sincronização dos demais módulos. Nenhum instalador do material original é executado pelo Nexo.
