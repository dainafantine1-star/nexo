# Plano de execução — NexoCRM

Data: 25/11/2026. Cópia isolada: Documentos/NexoCRM-Evolucao. Instalação anterior e seus dados preservados em Documentos/NexoCRM. Sem Docker ou Supabase. Não publicar nem operar contas reais sem configuração e autorização.

## Ordem, dependências e aceite

1. F01–F04: unificar identificadores comerciais, ficha, oportunidade, precedência de cadastro e exportação. Aceite: sincronização repetida preserva cardinalidade, apenas oportunidade vinculada muda, conflito local exige revisão, exportação sem segredos.
2. F05/F09: categorias e revisões de recursos, incluindo variações. Aceite: CRUD autorizado e edição obsoleta recusada no PHP real e adaptador simulado.
3. F06/F07/F08: suspensão imediata, revalidação após esperas e destinos seguros. Aceite: sessões revogadas, nenhum novo efeito após revogação, DNS privado bloqueado no modo hospedado.
4. F10: administração da plataforma separada, provisionamento inicial seguro e suporte temporário auditado. Aceite: todos os outros perfis recebem 403 nas operações da plataforma.
5. Acessos: funções/permissões, ativação, recuperação, encerramento de sessões e autenticação reforçada. Aceite: tokens de uso único, expiração, auditoria e ausência de autoelevação.
6. Loja: implantação por modelo, configurações versionadas, rascunho/publicação/rollback, páginas/seções e checklist domínio/HTTPS/pagamento/frete. Aceite: efeito no WordPress via adaptador; nenhuma publicação fictícia.
7. Comércio: categorias paginadas, mídia, prévia CSV, pedidos manuais, separação/entrega/rastreio, devolução por item, estoque e estados financeiros separados. Aceite: preços oficiais, revisão e idempotência.
8. CRM: ficha completa, responsável por ID, perda, segmentos, duplicados revisados e importação paginada com retomada. Aceite: nenhuma fusão por e-mail automático.
9. WhatsApp Cloud API: configuração por loja, webhooks autenticados, fila persistente, mídia, entrega e atendimento humano. Aceite local: isolamento, deduplicação, falhas/reinício; contrato/sandbox e homologação marcados separadamente.
10. Jornadas: eventos comerciais/carrinho identificado, consentimento, frequência, saída, fila, tentativas e pausa. Aceite: compra/descadastro impede novos lembretes e reinício não duplica envio.
11. IA: atendimento, transferência, orçamento e consumo configuráveis, preços/pedidos atuais e ações confirmadas. Aceite: negação de ações administrativas por padrão; indisponibilidade do provedor explícita.
12. Assinaturas: adaptador de cobrança, webhook verificado, reconciliação, planos/custos e divisão versionada sem preço ou percentual inventado. Aceite: evento repetido não duplica recebimento/participação.
13. Operação: implantação SQLite em volume persistente/instância única, HTTPS por proxy, logs, health/readiness, retenção, backup externo cifrado e recuperação. Aceite: pacote limpo e restauração verificada.
14. Verificação: typecheck, testes de domínio/API, Edge desktop/móvel, build e PHP. Atualizar matriz e evidências; distinguir simulação, sandbox e homologação real.

## Decisões iniciais

- WooCommerce é fonte de catálogo, compradores/contas de consumidores, pedidos e pagamento registrado pelo gateway. Nexo é fonte de contatos enriquecidos, oportunidades, tarefas, consentimentos, conversas, jornadas e operação da plataforma.
- Comprador com conta vinculado por site_id + customer_id. Convidado por site_id + order_id até associação manual auditada. E-mail/telefone não determinam fusão.
- Identificadores remotos sempre acompanhados da identidade da loja. Valores monetários em unidades menores inteiras e moeda explícita.
- Estado de entrega do Nexo não confirma pagamento. Compra só afeta oportunidade explicitamente vinculada. Cancelamento/reembolso são registrados sem reabrir ou concluir oportunidades alheias.
- Evolução em cópia sem segredos. Antes de atualizar a instalação ativa: backup verificado e migrações novas; não reinicializar dados.
- Credenciais ausentes não bloqueiam implementação de contratos e testes isolados, mas bloqueiam declaração de homologação real.

## Fechamento da execução local — 26/11/2026

As etapas de implementação e verificação local acima foram executadas. Resultado: 92 testes Node, 30 cenários Edge, tipagem/build e contratos PHP aprovados. A instalação Documentos/NexoCRM foi atualizada após backup verificado; a partida real e o acesso anterior foram conferidos, preservando .env, chaves, bancos, código anterior e material Deskcomm. Não foi criado cliente demonstrativo.

A conclusão externa depende das contas/infraestrutura ainda não configuradas e da homologação autenticada e real. MATRIZ-ACEITE.md e STATUS-IMPLEMENTACAO.md distinguem os graus de evidência e os limites funcionais. O pacote limpo é produzido por scripts/package-delivery.ps1, com manifesto e verificação de cada membro compactado. Operação e recuperação estão em docs/OPERACAO.md; o roteiro externo está em docs/HOMOLOGACAO.md.
