<?php
require __DIR__.'/store-plugin-contract.php';
final class EventsWPDB extends FakeWPDB{
 public $events=array();public $carts=array();
 function insert($table,$data,$formats=array()){$data['id']=count($this->events)+1;$this->events[]=$data;return 1;}
 function replace($table,$data,$formats=array()){$this->carts[$data['customer_id']]=$data;return 1;}
 function get_var($q){if(is_string($q))return strpos($q,'MAX(id)')!==false?count($this->events):count($this->carts);return parent::get_var($q);}
 function get_row($q,$format){if(strpos($q['sql'],'nexo_identified_carts')!==false)return$this->carts[$q['args'][0]]??null;return parent::get_row($q,$format);}
 function get_results($q,$format){if(strpos($q['sql'],'nexo_change_log')!==false)return array_slice(array_values(array_filter($this->events,function($x)use($q){return$x['id']>$q['args'][0]&&$x['id']<=$q['args'][1];})),0,100);return array_slice(array_values($this->carts),$q['args'][0],100);}
}
$wpdb=new EventsWPDB();$options['nexo_crm_events_schema']=2;$eventConsent='yes';$cartQty=2;
function wc_get_product($id){return new class($id){private $id;function __construct($id){$this->id=$id;}function is_type($type){return$type==='variation'&&$this->id===11;}function get_parent_id(){return 10;}};}
function get_user_meta($id,$key,$single){global$eventConsent;return$eventConsent;}
function WC(){return(object)array('cart'=>new class{function get_cart(){global$cartQty;return array(array('product_id'=>10,'variation_id'=>11,'quantity'=>$cartQty));}});}
function wc_get_cart_url(){return'https://fixture.example.test/cart';}
Nexo_CRM_Events::product(11);check($wpdb->events[0]['remote_id']===10,'Variação deve atualizar o produto pai');
Nexo_CRM_Events::before_delete_post(11,(object)array('post_type'=>'product_variation'));check($wpdb->events[1]['remote_id']===10,'Exclusão direta deve registrar o pai antes de apagar');
Nexo_CRM_Events::before_delete_post(10,(object)array('post_type'=>'product'));check($wpdb->events[2]['action']==='delete','Produto excluído deve ser tombstone');
Nexo_CRM_Events::customer(10);check(!str_contains(json_encode($wpdb->events),'password'),'Log guarda somente identificadores');
for($i=0;$i<105;$i++)Nexo_CRM_Events::order(1000+$i);
$r=new WP_REST_Request('GET','/nexo-crm/v1/changes');$r->params=array('cursor'=>0);$a=Nexo_CRM_Events::changes($r)->get_data();check(count($a['events'])===100&&$a['has_more'],'Primeira página do log');
$r->params['cursor']=$a['cursor'];$b=Nexo_CRM_Events::changes($r)->get_data();check(count($b['events'])===9&&!$b['has_more'],'Retomada do cursor sem perda');
$logged=false;Nexo_CRM_Events::remember_cart();check(count($wpdb->carts)===0,'Visitante anônimo não cria identidade');
$logged=true;Nexo_CRM_Events::remember_cart();$count=count($wpdb->events);Nexo_CRM_Events::remember_cart();check(count($wpdb->events)===$count,'Carrinho repetido não duplica evento');
$payload=json_decode($wpdb->carts[10]['payload'],true);check($payload['customer_id']===10&&$payload['consent']===true,'Carrinho autenticado com consentimento explícito');
$eventConsent='no';Nexo_CRM_Events::remember_cart();check(json_decode($wpdb->carts[10]['payload'],true)['consent']===false,'Descadastro é publicado para cancelar lembretes');
echo "Eventos PHP aprovados: identidades, exclusão, cursor e carrinho com consentimento.\n";
