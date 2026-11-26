# Estado da implementação — NexoCRM 0.2.0

Entrega local em 26/11/2026. Desenvolvimento isolado em C:/Users/daina/Documents/NexoCRM-Evolucao. Instalação atualizada em C:/Users/daina/Documents/NexoCRM, disponível em http://localhost:4317. SISLAM não foi alterado. Node 24/SQLite mantidos; sem Docker/Supabase.

## Implementado

- Correções F01–F10: ficha WooCommerce, oportunidade explícita, atualização por campo/conflitos, exportação, categorias, suspensão, revogação Google após esperas, destinos públicos fixados, revisão de variações e dono da plataforma separado.
- Equipes/permissões, convites/recuperação por e-mail e TOTP; atualização da própria conta com senha e MFA.
- Catálogo simples/variável, imagens, categorias/atributos, CSV com prévia/erros/atualização por SKU, ajustes/alertas de estoque; listas paginadas.
- Pedidos manuais com preços Woo, entrega/retirada/rastreio separados do pagamento, notas, cancelamento não pago e devolução por item com revisão/confirmação e idempotência.
- Modelo de loja, identidade, seções, prévias, rascunho/publicação/recuperação; páginas/posts/categorias/mídia; configuração dos gateways, frete e notificações existentes.
- WhatsApp Cloud com webhook assinado, deduplicação, identidades revisadas, fila persistente, transferências, notas internas, mídia, status e conferência de envios incertos.
- Carrinhos autenticados com consentimento, jornadas persistentes, saídas por compra/resposta/descadastro, pausa/reativação e atribuição operacional configurável.
- IA generativa e transcrição por modelo configurado, rascunho assistido, fontes atualizadas, orçamento/consumo e custos desconhecidos com reconciliação/conferência. Sem chave: guia local identificado.
- Stripe para assinatura, faturas/recebimentos e participação por período; relatórios distintos de loja, atribuição e serviço.
- Sincronização incremental; exportação funcional; backup local/externo S3 cifrado; restauração isolada com integrações/filas pausadas; monitoramento/alertas e templates de hospedagem.

## Verificação concluída

- Typecheck e build aprovados.
- 92 testes Node/API/domínio aprovados, sem falhas/ignorados.
- Edge: 11 cenários CRM + 9 WooCommerce + 10 evolução = 30 cenários aprovados, com computador/celular e sem erro JavaScript capturado.
- Sintaxe dos quatro arquivos PHP aprovada; contratos executáveis de core, loja, configuração e eventos aprovados.
- Testes com 130 produtos, 120 mensagens e importação de 155 contatos, além de isolamento, revisão, falhas, reinício, consentimento, reembolso/estoque, custos, exportação e recuperação.
- Inicializador corrigido e verificado em partida real e segunda chamada reutilizando somente a mesma versão/instalação. Login anterior autenticado; bancos/chaves/acessos preservados; backup anterior às migrações verificado. Evidência sanitizada em artifacts/instalacao-local.json.
- Nenhum cliente ou pedido de exemplo criado na instalação do usuário. O ambiente possui zero lojas cadastradas após a atualização, como antes dela.

Evidências detalhadas: artifacts/verificacao-final.json e relatórios/capturas de navegador. Testes usam adaptadores simulados e PHP com stubs; não comprovam uso autenticado de provedores.

## Preservação e entrega

Antes da atualização foi criado backup técnico verificado. O código anterior foi preservado em pasta privada .data/software-backups; a inicialização também verificou novo snapshot antes das migrações. .env, master.key, acessos e identidade da agência foram comparados e preservados. DeskcommCRM-main continua na pasta original, sem execução automática.

Novas migrações: db/platform/004–010 e db/tenant/008–024. Migrações anteriores não foram reescritas. O pacote de entrega exclui bancos, credenciais, .env, backups, node_modules e documentos históricos desatualizados. Inclui código ativo, plugin instalável, guias, testes e evidências locais sanitizadas.

Pacote: downloads/NexoCRM-0.2.0-entrega.zip; manifesto e SHA-256 acompanham o arquivo. O gerador confere cada arquivo compactado antes da entrega.

## Dependências externas — ainda não homologado em produção

Falta cadastrar/configurar, conforme o uso escolhido: WordPress HTTPS com plugin e senha de aplicação; Google OAuth; Meta WhatsApp e webhooks; OpenRouter/modelos; Resend; Stripe; destino S3/alertas; domínio e hospedagem persistente. O dono da plataforma deve provisionar seu próprio acesso privado e TOTP. Nenhuma credencial precisa ser enviada pelo chat.

Os adaptadores e campos estão implementados. Sandbox autenticado e homologação real controlada permanecem pendentes. Não foi realizada compra, cobrança, reembolso, mensagem ou publicação em loja real.

## Limites que não se resolvem apenas com chave

- Infraestrutura WordPress/hospedagem/domínio/HTTPS não foi provisionada.
- Atualização de plugins/temas e backup/restauração do WordPress dependem da hospedagem.
- Atendimento IA é assistido; não envia respostas ou decide reembolsos autonomamente.
- Participação calcula valores, sem split/repasse bancário automático; não há conciliação integral de todos os recebíveis/taxas da loja.
- Material Deskcomm preservado; conector opcional importa contatos, sem sincronização automática de seus outros módulos.
- Operação de instância única, limites de volume e ausência de ensaio de carga/segurança independente estão documentados.

Não declarar “produção integralmente homologada”. Próximo passo: seguir docs/HOMOLOGACAO.md em ambientes autorizados, registrar resultados e só depois liberar uso comercial real. Iniciar/atualizar/recuperar/perfis: docs/OPERACAO.md. Configurar serviços: docs/INTEGRACOES.md.
