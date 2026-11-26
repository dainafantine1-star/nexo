# Evidências da entrega 0.2.0

Execute scripts/verificar-entrega.mjs para reproduzir tipagem, suíte completa Node, build, lint PHP, contratos PHP e três percursos no Edge. PHP pode ser indicado pela variável NEXO_PHP_BIN; Edge deve estar instalado. Não usa credenciais reais.

## Artefatos

- artifacts/instalacao-local.json: partida real, versão, login anterior e preservação de dados/segredos, sem expor valores.
- artifacts/verificacao-final.json: comandos e resultado da rodada final.
- artifacts/browser-report.json: CRM local, permissões, agenda e layout.
- artifacts/wordpress/report.json: produtos, pedidos, relatório e layout Woo com adaptador simulado.
- artifacts/evolution/report.json: volume/paginação, ficha, duplicados, atendimento, modelo/publicação/configurações, conteúdo, assinatura não configurada e plataforma TOTP.
- Capturas nas pastas artifacts mostram apenas fixtures temporárias; não são registros de cliente real.
- tests/events-plugin-contract.php executa também os contratos de core, loja e configuração do plugin.

Os testes antigos de checkout/marcação manual usam uma opção de compatibilidade exclusiva dos testes. O modo normal bloqueia checkout local e não cria catálogo fictício. Um teste aprovado desse caminho não significa que exista pagamento externo.

Os contratos PHP executam os arquivos distribuídos do plugin, com funções WordPress substituídas por stubs. São mais próximos do contrato que só simular a API no Node, mas não substituem WordPress/MySQL/tema/gateway instalados. Nenhum sandbox autenticado de provedor foi utilizado.

Resultados finais e totais ficam em STATUS-IMPLEMENTACAO.md e MATRIZ-ACEITE.md. Cada pendência externa tem procedimento em HOMOLOGACAO.md.
