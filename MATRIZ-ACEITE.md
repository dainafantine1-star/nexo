# Matriz de aceite — NexoCRM 0.2.0

Entrega: 26/11/2026. L = banco temporário e adaptador simulado; P = plugin PHP executado com stubs WordPress. S = sandbox autenticado; R = operação real controlada. Somente L/P e verificação local da instalação foram executados. S/R continuam pendentes conforme docs/HOMOLOGACAO.md.

| Requisito | Código principal | Teste/evidência | Situação e limite |
|---|---|---|---|
| F01 ficha/pedidos | commercial.ts, listings.ts, crm-profile.js | evolution.test.ts, commerce-workflows.test.ts; Edge evolução ficha/paginação | L aprovado; identidade Woo e ficha única; R pendente |
| F02 oportunidade explícita | commercial.ts, commerce_links, migração 024 | evolution F02; teste de edição posterior no mesmo milissegundo | L aprovado; só vínculo explícito, reembolso parcial exige revisão |
| F03 precedência/conflito | reconcileBuyer, resolveContactConflict | evolution F03 e cadastro Woo atual vs pedido histórico | L aprovado; preserva notas/etiquetas |
| F04 exportação funcional | commercialExport, functionalData, /export | evolution F04 e remoção de segredos/metadados | L aprovado; comércio, relações, registros, revisões e comunicações; separado de backup |
| F05 categorias | commerce.js, plugin proxy | evolution F05; PHP e Edge Woo | L/P aprovados; site real pendente |
| F06 desligamento | permissions.ts, database.ts, team/agency-access | evolution F06 e integration.test.ts | L aprovado; sessão/login revogados, autoria mantida |
| F07 Google | google.ts, epoch, guardas e reconciliação | evolution: revogação, OAuth concorrente e resposta perdida; integration | L aprovado; OAuth/S/R pendentes |
| F08 destinos | outbound.ts, original.ts, wordpress.ts | evolution F08: DNS interno, redes especiais, localhost explícito | L aprovado; HTTPS/DNS fixado, sem redirects; ensaio hospedado pendente |
| F09 revisão/concorrência | plugin proxy/configuration/store, WordPressCommerce | PHP: revisão, idempotência, trava e falha parcial; evolution variação obsoleta | L/P aprovados; escrita do conector serializada; WP externo ainda requer homologação |
| F10 dono separado | platform.ts, mfa.ts, platform-owner.ts | providers F10; Edge plataforma com TOTP | L aprovado; provisionamento privado obrigatório, sem promoção da agência |
| Acessos e equipes | access.ts, permissions.ts, profile API/UI | integration, evolution, providers, profile.test.ts; Edge perfil | L aprovado; convites/recuperação dependem de entrega de e-mail real |
| Preparação/publicação | includes-store.php, store-design.js | store-plugin-contract.php; Edge rascunho/publicação/rollback e iframe | L/P aprovados; prepara loja existente; hospedagem/WordPress real pendentes |
| Conteúdo/configuração | content.js, includes-configuration.php | store-api.test.ts, PHP configuração e Edge páginas/gateway/notificações | L/P aprovados; dependem de permissões e plugins instalados na loja |
| Catálogo/CSV/imagem | catalog-import.ts, commerce*.js | commerce-workflows: pai/variação, update por SKU, prévia/erros; Edge Woo | L/P aprovados; arquivos maiores são divididos explicitamente |
| Estoque/cancelamento | commerce-operations.ts, includes-configuration.php | ajuste com revisão, resposta perdida/reconciliação, cancelamento; Edge ajuste negativo | L/P aprovados; alertas nativos incluem variações; não audita todo histórico externo |
| Pedido/entrega/devolução | commerce-operations.ts, plugin Woo proxy | preço do servidor, entrega sem pagar, item/refund/restock/idempotência; Edge Woo | L/P aprovados; gateway autenticado/S/R pendentes |
| Paginação/volume | listings.ts/js, history.ts, índices 018 | 130 produtos, 120 mensagens; históricos e contexto IA paginados | L/Edge aprovados; limites operacionais documentados |
| CRM e duplicados | commercial.ts, duplicates.ts, duplicate-review.js | revisão sem fusão, ficha fora da primeira página, associação explícita | L/Edge aprovados; não mescla por e-mail/telefone |
| Ponte original | original.ts, import cursor | evolution: 155 contatos/2 lotes e confirmação repetida | L aprovado; somente contatos, requer instalação original operante |
| WhatsApp Cloud | whatsapp.ts, communication-links.ts, communications.js | providers: HMAC/dedupe, fila/status, timeout, consentimento, associação, mídia/STT/transferência | L aprovado; número/conta/webhook autenticados e R pendentes |
| Jornadas/carrinhos | journeys.ts, carts.ts, includes-events.php | providers e commerce-workflows; events-plugin-contract.php | L/P aprovados; autenticado/consentimento/saídas/reinício; Meta/WP S/R pendentes |
| IA e consumo | ai-provider.ts, assistant.ts, operations.ts | custos zero/desconhecido/reconciliação/manual, STT único, contexto limitado | L aprovado; chave/modelos reais pendentes; atendimento assistido |
| Assinatura/participação | billing.ts, platform.ts, service-billing.js | providers: assinatura, webhook repetido, centavos, invoice aberta e reconciliação; Edge sem cobrança configurada | L aprovado; Stripe test/live pendentes; sem repasse automático |
| Atribuição | attribution.ts/js | entrega antes da compra, UTC explícito, refunds e não causalidade | L aprovado; janela desativada por padrão; relatório paginado |
| Incremental | wordpress.ts, includes-events.php | carga inicial/cursor/upsert/delete/falha preserva cache; PHP cursor e eventos | L/P aprovados; site real e carga operacional pendentes |
| Backup e restauração | backups.ts, s3-backup.ts, upgrade-backup.ts | backup-external, upgrade e commerce-workflows: hash, chave errada, adulteração, retenção, restore pausado | L aprovado; S3 real e RTO/RPO pendentes |
| Operação/hospedagem | instance-lock.ts, monitoring.ts, deploy, launcher | segunda instância recusada; instalação-local.json; health/ready e login anterior | Local aprovado; templates não instalados em servidor público |
| Preservação/pacote | inventário, backup pré-migração, package-delivery.ps1 | identidade/chaves/arquivos privados preservados; ZIP verificado por hash de cada membro | Local aprovado; Deskcomm original e SISLAM preservados |

## Resultado da rodada final

Typecheck e build aprovados; 92 testes Node aprovados (zero falhas/ignorados); Edge 11 CRM + 9 Woo + 10 evolução, sem erro JavaScript capturado; sintaxe dos quatro arquivos PHP e contratos core/loja/configuração/eventos aprovados.

artifacts/verificacao-final.json registra a execução; relatórios de navegador em artifacts/browser-report.json, artifacts/wordpress/report.json e artifacts/evolution/report.json. Capturas são fixtures temporárias. Após essa rodada, o tratamento do inicializador para servidor desligado foi corrigido e validado por partida real/reutilização e preservação em artifacts/instalacao-local.json.

A instalação anterior tinha zero clientes/lojas, preservados como zero; nenhum dado demonstrativo foi inserido na atualização. As limitações externas e funcionais que não são apenas falta de chave estão em STATUS-IMPLEMENTACAO.md e docs/ARQUITETURA.md.
