# Homologação externa — pendente

Atualização: 25/11/2026. Esta entrega não operou loja real, conta Google, número Meta, chave paga de IA, Resend, Stripe autenticado ou bucket do usuário. L = testes locais com adaptadores; P = código PHP executado com stubs WordPress. Não chamar L/P de sandbox autenticado ou homologação real.

## Preparação

Responsável do cliente deve configurar os serviços no painel. Use primeiro loja de staging, número e destinatários de teste, Google de teste e Stripe test. No caso de WordPress, instale o plugin atual e confirme que o tema preserva os hooks necessários. Não faça compras/reembolsos ou mensagens de produção apenas para reproduzir fixtures dos testes.

Registre para cada caso: data, ambiente, versões Node/WordPress/WooCommerce/plugin, responsável, IDs da operação (sem segredos), resultado, evidência sanitizada e eventual falha. Não coloque dados pessoais ou credenciais nos relatórios compartilhados.

## Casos necessários em ambiente autenticado

| Caso | Procedimento e aceite | Estado |
|---|---|---|
| Acesso e isolamento | Agência, lojista, funcionário e consumidor; negar consulta/API de outro ambiente; suspender e revogar sessão | L aprovado; ensaio hospedado pendente |
| Preparar/publicar | Rascunho de modelo, imagens reais, seções, prévias; publicar e recuperar página anterior | L/P aprovados; WordPress autenticado pendente |
| Conteúdo/configuração | Página/post/categoria; edição obsoleta recusada; segredo de gateway preservado vazio; frete/retirada/notificação real | L/P aprovados; pendente |
| Catálogo | Simples/variável, preços/promos, categorias, atributos, imagem, CSV com atualização e erros; estoque por variação | L/P aprovados; pendente |
| Compra do consumidor | Checkout WooCommerce com gateway de teste; confirmação canônica; estoque e conta do consumidor corretos | L aprovado; compra autenticada pendente |
| Ficha/oportunidade | Sincronizar compra duas vezes; um histórico, contato correto e apenas oportunidade vinculada concluída | L aprovado; pendente |
| Cadastro/duplicidade | Alteração Woo de cadastro e edição local simultânea; revisão sem apagar etiqueta/nota | L aprovado; pendente |
| Entrega/cancelamento | Entrega e rastreio sem marcar pagamento; cancelar não pago; não duplicar reposição | L/P aprovados; pendente |
| Devolução/reembolso | Por item/quantidade, prévia e confirmação, gateway de teste; conferir reembolso e reposição | L/P aprovados; gateway autenticado pendente |
| Falhas/revisões | Edição concorrente; resposta perdida depois de efeito; recuperar chave original sem novo efeito | L/P aprovados; ensaio remoto pendente |
| Google | OAuth próprio, escolha de agenda, ida/volta, revogação durante espera e conferência de resultado incerto | L aprovado; OAuth autenticado pendente |
| WhatsApp | Challenge/HMAC real, recebimento no ambiente certo, identidade revisada, resposta, mídia, estados e transferência | L aprovado; número autenticado pendente |
| Jornadas | Carrinho com conta/consentimento, pagamento pendente, compra antes do prazo, descadastro, pausa, reinício e reativação | L/P aprovados; mensagens autorizadas pendentes |
| IA/áudio | Modelo compatível, pergunta com fonte atual, rascunho, transcrição e custos reais/limite de chave | L aprovado; chave/modelo pendentes |
| Resend | Remetente verificado, chegada na caixa, expiração/uso único, suspensão e MFA preservado | L aprovado; entrega real pendente |
| Serviço Stripe | Assinar em test, invoice paga repetida, inadimplência, portal/cancelamento, reconciliação e participação por período | L aprovado; test autenticado pendente |
| Backup externo | PUT/GET no bucket privado real, versão, chave offline, recuperação em servidor isolado e integrações pausadas | L aprovado; S3 autenticado pendente |
| Hospedagem | Instância única, reinício automático, volume, HTTPS, cookies/callbacks, firewall, monitor externo e alertas | Templates e verificações locais; servidor pendente |

## Liberação controlada real

Depois dos testes autenticados, o responsável deve decidir pela produção e autorizar os destinatários, valores e operações da homologação real. Registre explicitamente o que será cobrado, enviado, publicado ou reembolsado. Configure as credenciais de produção no próprio sistema. A flag de cobrança live não é habilitada automaticamente.

Condição final de uso comercial: percorrer a loja preparada/publicada → consumidor compra → gateway confirma → estoque/ficha/oportunidade consistentes → atendimento recebe/responde → jornada cancela lembrete incompatível → equipes/permissões/participação e recuperação verificadas. Até isso ocorrer, o estado é “implementado com verificação local; homologação externa pendente”, não “produção integralmente homologada”.

## Limites que não são falta de chave

- Hospedagem e instalação WordPress/domínio/HTTPS exigem infraestrutura; não foram comprados ou provisionados.
- O plugin não atualiza plugins/temas nem restaura/backupeia o WordPress; usar a hospedagem e sua política.
- Consumidor opera no WooCommerce; não existe checkout paralelo no Nexo.
- Atendimento IA é assistido e exige confirmação humana, sem respostas autônomas.
- Participação não executa split ou transferência bancária automática; relatórios da loja não conciliam todos os recebíveis/taxas dos gateways.
- O conector Deskcomm importa contatos; não integra automaticamente conversas, agentes e demais módulos do outro aplicativo.
- Dimensionamento/carga, teste de penetração independente, RTO/RPO real e disponibilidade dependem de ensaio na hospedagem escolhida.
