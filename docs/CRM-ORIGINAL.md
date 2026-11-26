# Material DeskcommCRM

O usuário forneceu o ZIP original e autorizou preservá-lo. Sua cópia integral permanece em Documentos/NexoCRM/DeskcommCRM-main, independente do runtime server/public/db do Nexo. Não houve execução automática de instaladores, Docker ou Supabase.

O pacote limpo de evolução distribui o código ativo do Nexo e seu plugin. Não duplica o arquivo original nem bancos/segredos. A preservação da origem está registrada em artifacts/inventario-origem.json e docs/origem-verificada.json na cópia de trabalho.

O conector opcional em Integrações importa somente contatos: prévia, confirmação de lote, cursor opaco e retomada; não interrompe silenciosamente nos primeiros 100. Vínculos usam a identidade original; alterações locais ficam preservadas como conflito. Conversas, pedidos e agentes do material original não estão sincronizados.

Não instale um segundo CRM comercial para operar os mesmos históricos como se estivessem unificados. A implantação original depende de infraestrutura própria, adiada pelo usuário. O runtime desta entrega permanece Node.js/SQLite sem Supabase.
