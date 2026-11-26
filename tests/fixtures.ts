import {writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {Store} from '../server/database.ts';
import {token} from '../server/security.ts';
export async function seedExamples(store:Store){const agencyId=String(store.platform.get('SELECT id FROM agencies LIMIT 1')!.id),accounts=[readFileSync(join(store.directory,'ACESSOS-LOCAIS.txt'),'utf8')];
    for (const [name, slug, segment, owner] of [['Aurora Moda', 'aurora-moda', 'Moda e acessórios', 'Mariana Costa'], ['Casa Flora', 'casa-flora', 'Casa e decoração', 'João Almeida']]) {
      const pwd = token().slice(0, 20), address = slug + '@nexo.local';
      const w = await store.createWorkspace(agencyId, name, slug, address, owner, pwd, segment, 55000); const db = store.tenant(w.id);
      accounts.push('Cliente: ' + name, 'Ambiente: ' + slug, 'E-mail: ' + address, 'Senha: ' + pwd, '');
      const c1 = db.insert('contacts', { name: slug === 'aurora-moda' ? 'Camila Oliveira' : 'Beatriz Lima', email: '', phone: '', source: 'Demonstração', tags: ['Novo contato'], notes: 'Cadastro fictício para explorar o sistema.' });
      const c2 = db.insert('contacts', { name: 'Rafael Santos', email: '', phone: '', source: 'Demonstração', tags: ['Recorrente'], notes: '' });
      db.insert('deals', { title: 'Primeiro atendimento', contact_id: c1.id, stage: 'Novo contato', value_cents: 27900, owner: owner });
      db.insert('deals', { title: 'Seleção de produtos', contact_id: c2.id, stage: 'Proposta enviada', value_cents: 45900, owner: owner });
      db.insert('tasks', { title: 'Preparar catálogo da loja', status: 'pending', due: new Date().toISOString().slice(0, 10), owner, description: 'Revise os produtos e publique a vitrine quando estiver pronta.' });
      const p1 = db.insert('products', { name: slug === 'aurora-moda' ? 'Camisa de linho' : 'Vaso orgânico', price_cents: 18900, stock: 12, category: slug === 'aurora-moda' ? 'Vestuário' : 'Decoração', sku: 'DEMO-001', description: 'Produto fictício para demonstração.', color: '#d8e7dc' });
      db.insert('products', { name: slug === 'aurora-moda' ? 'Bolsa essencial' : 'Luminária natural', price_cents: 27900, stock: 4, category: 'Coleção essencial', sku: 'DEMO-002', description: 'Produto fictício para demonstração.', color: '#eadfd4' });
      db.insert('orders', { number: 'DEMO-001', contact_id: c1.id, customer_name: String(c1.name), items: [{ product_id: p1.id, name: p1.name, quantity: 1, unit_cents: 18900 }], total_cents: 18900, payment_status: 'pending', fulfillment_status: 'new', demo: true });
      const conversation = db.insert('conversations', { contact_id: c1.id, title: String(c1.name), status: 'open', channel: 'local', preview: 'Olá! Gostaria de saber mais sobre os produtos.' });
      db.insert('messages', { conversation_id: conversation.id, role: 'customer', text: 'Olá! Gostaria de saber mais sobre os produtos.', channel: 'local' });
    }
writeFileSync(join(store.directory,'ACESSOS-LOCAIS.txt'),accounts.join('\r\n'));}
