# Referências oficiais dos contratos

Consultadas durante a implementação; referência da entrega: 25/11/2026. Referência técnica não é prova de autenticação em conta do cliente. Testes desta entrega usam adaptadores locais e execução PHP com stubs.

- WordPress REST e autenticação por senha de aplicação: https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/
- WordPress exclusão de posts: https://developer.wordpress.org/reference/hooks/before_delete_post/
- WooCommerce REST: https://woocommerce.github.io/woocommerce-rest-api-docs/
- WooCommerce HPOS e CRUD: https://developer.woocommerce.com/docs/features/orders/high-performance-order-storage/recipe-book/
- Compatibilidade dos hooks no checkout por blocos: https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/
- Estoque oficial (inclui variações): https://raw.githubusercontent.com/woocommerce/woocommerce/trunk/plugins/woocommerce/src/Admin/API/Reports/Stock/Controller.php
- Reposição nativa por cancelamento/devolução: https://raw.githubusercontent.com/woocommerce/woocommerce/trunk/plugins/woocommerce/includes/wc-stock-functions.php
- Google OAuth Web/PKCE e Calendar: https://developers.google.com/identity/protocols/oauth2/web-server e https://developers.google.com/workspace/calendar/api/v3/reference
- Meta mensagens e janela de atendimento: https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages
- Meta webhooks: https://developers.facebook.com/docs/graph-api/webhooks/getting-started/
- OpenRouter chat: https://openrouter.ai/docs/api/api-reference/chat/send-chat-completion-request
- OpenRouter transcrição: https://openrouter.ai/docs/guides/overview/multimodal/stt
- OpenRouter metadados de geração/custo: https://openrouter.ai/docs/api/api-reference/generations/get-generation
- Resend envio: https://resend.com/docs/api-reference/emails/send-email
- Stripe versão fixada e mudanças: https://docs.stripe.com/changelog (2026-11-18.endive)
- Stripe assinatura de webhooks: https://docs.stripe.com/webhooks/signature
- Stripe faturas e assinaturas: https://docs.stripe.com/api/invoices/object e https://docs.stripe.com/api/subscriptions/object
- AWS assinatura SigV4: https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
- AWS gravação/leitura e integridade: https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html e https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html
- AWS Object Lock: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
- IANA endereços especiais: https://www.iana.org/assignments/iana-ipv4-special-registry/ e https://www.iana.org/assignments/iana-ipv6-special-registry/

O Nexo usa AES-GCM em formato próprio para backup, não o formato do cliente AWS Encryption SDK. Leitura/hash após upload confirma os bytes recuperados; ETag isolado não é tratado como prova de integridade. Retenção imutável depende da configuração do bucket/provedor.
