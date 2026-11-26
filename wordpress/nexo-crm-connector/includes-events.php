<?php
if (!defined('ABSPATH')) { exit; }
final class Nexo_CRM_Events {
 public static function install() {
  global $wpdb;
  require_once ABSPATH.'wp-admin/includes/upgrade.php';
  $table=$wpdb->prefix.'nexo_change_log'; $charset=$wpdb->get_charset_collate();
  dbDelta("CREATE TABLE $table (id bigint(20) unsigned NOT NULL AUTO_INCREMENT, kind varchar(30) NOT NULL, remote_id bigint(20) unsigned NOT NULL, action varchar(12) NOT NULL, created_at datetime NOT NULL, PRIMARY KEY  (id)) $charset;");
  $carts=$wpdb->prefix.'nexo_identified_carts';
  dbDelta("CREATE TABLE $carts (customer_id bigint(20) unsigned NOT NULL, cart_hash varchar(64) NOT NULL, payload longtext NOT NULL, updated_at datetime NOT NULL, PRIMARY KEY  (customer_id)) $charset;");
  update_option('nexo_crm_events_schema',2,false);
 }
 public static function upgrade(){if((int)get_option('nexo_crm_events_schema',0)!==2)self::install();}
 public static function routes(){register_rest_route('nexo-crm/v1','/changes',array('methods'=>'GET','callback'=>array(__CLASS__,'changes'),'permission_callback'=>array('Nexo_CRM_Connector','permission')));}
 public static function cart_routes(){register_rest_route('nexo-crm/v1','/carts(?:/(?P<customer>[0-9]+))?',array('methods'=>'GET','callback'=>array(__CLASS__,'carts'),'permission_callback'=>array('Nexo_CRM_Connector','permission')));}
 public static function carts($r){global$wpdb;$table=$wpdb->prefix.'nexo_identified_carts';$id=absint($r->get_param('customer'));if($id){$row=$wpdb->get_row($wpdb->prepare("SELECT payload FROM $table WHERE customer_id=%d",$id),ARRAY_A);return$row?new WP_REST_Response(json_decode($row['payload'],true)):new WP_Error('nexo_cart_missing','Carrinho não encontrado.',array('status'=>404));}$page=max(1,absint($r->get_param('page')??1));$rows=$wpdb->get_results($wpdb->prepare("SELECT payload FROM $table ORDER BY customer_id LIMIT 100 OFFSET %d",($page-1)*100),ARRAY_A);$total=(int)$wpdb->get_var("SELECT count(*) FROM $table");$response=new WP_REST_Response(array_map(function($row){return json_decode($row['payload'],true);},$rows));$response->header('X-WP-TotalPages',max(1,(int)ceil($total/100)));return$response;}
 public static function remember_cart(){
  if(!is_user_logged_in()||!function_exists('WC')||!WC()->cart)return;
  global$wpdb;$customer=get_current_user_id();$consent=get_user_meta($customer,'_nexo_reminder_consent',true)==='yes';$table=$wpdb->prefix.'nexo_identified_carts';$old=$wpdb->get_row($wpdb->prepare("SELECT cart_hash FROM $table WHERE customer_id=%d",$customer),ARRAY_A);if(!$consent&&!$old)return;
  $items=array();foreach(WC()->cart->get_cart()as$item)$items[]=array('product_id'=>absint($item['product_id']),'variation_id'=>absint($item['variation_id']??0),'quantity'=>absint($item['quantity']));
  $hash=hash('sha256',wp_json_encode(array($items,$consent)));if($old&&hash_equals($old['cart_hash'],$hash))return;
  $payload=array('id'=>$customer,'customer_id'=>$customer,'cart_hash'=>$hash,'items'=>$items,'consent'=>$consent,'consent_source'=>'Preferência explícita em Minha conta WordPress','updated_at'=>gmdate('c'),'cart_url'=>wc_get_cart_url());
  $saved=$wpdb->replace($table,array('customer_id'=>$customer,'cart_hash'=>$hash,'payload'=>wp_json_encode($payload),'updated_at'=>current_time('mysql',true)),array('%d','%s','%s','%s'));if($saved!==false)self::log('carts',$customer);
 }
 public static function preference_form(){if(!is_user_logged_in())return;$checked=get_user_meta(get_current_user_id(),'_nexo_reminder_consent',true)==='yes';echo'<section><h2>Preferências de atendimento</h2><p>Autorize lembretes sobre seu carrinho, pedidos e ofertas pelo WhatsApp da loja. Você pode retirar a autorização aqui ou responder SAIR. Visitantes sem conta não são identificados pelo conector.</p><form method="post">';wp_nonce_field('nexo_reminder_preference','nexo_reminder_nonce');echo'<label><input type="checkbox" name="nexo_reminder_consent" value="yes" '.checked($checked,true,false).'> Quero receber essas mensagens</label><button type="submit" name="nexo_save_preference" value="1">Salvar preferência</button></form></section>';}
 public static function save_preference(){if($_SERVER['REQUEST_METHOD']!=='POST'||!isset($_POST['nexo_save_preference']))return;if(!is_ssl()||!is_user_logged_in()||!isset($_POST['nexo_reminder_nonce'])||!wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['nexo_reminder_nonce'])),'nexo_reminder_preference'))return;update_user_meta(get_current_user_id(),'_nexo_reminder_consent',isset($_POST['nexo_reminder_consent'])?'yes':'no');self::remember_cart();wc_add_notice('Preferência de comunicação atualizada.','success');wp_safe_redirect(wc_get_page_permalink('myaccount'));exit;}
 public static function log($kind,$id,$action='upsert') {global $wpdb;if(!$id||!get_option('nexo_crm_events_schema'))return;$wpdb->insert($wpdb->prefix.'nexo_change_log',array('kind'=>$kind,'remote_id'=>absint($id),'action'=>$action,'created_at'=>current_time('mysql',true)),array('%s','%d','%s','%s'));}
 public static function product($id){$p=wc_get_product($id);self::log('products',$p&&$p->is_type('variation')?$p->get_parent_id():$id);}
 public static function before_delete_post($id,$post){if($post->post_type==='product_variation')self::product($id);elseif($post->post_type==='product')self::deleted_product($id);}
 public static function deleted_product($id){self::log('products',$id,'delete');}
 public static function order($id){self::log('orders',$id);}
 public static function deleted_order($id){self::log('orders',$id,'delete');}
 public static function customer($id){self::log('customers',$id);}
 public static function deleted_customer($id){self::log('customers',$id,'delete');}
 public static function changes($r) {global $wpdb;$table=$wpdb->prefix.'nexo_change_log';$cursor=filter_var($r->get_param('cursor')??0,FILTER_VALIDATE_INT);if($cursor===false||$cursor<0)return new WP_Error('nexo_cursor','Cursor inválido.',array('status'=>422));$head=(int)$wpdb->get_var("SELECT COALESCE(MAX(id),0) FROM $table");if($cursor>$head)return new WP_Error('nexo_cursor_reset','O histórico foi restaurado. Execute uma nova sincronização completa.',array('status'=>409));if($r->get_param('head')==='1')return new WP_REST_Response(array('head'=>$head,'events'=>array(),'cursor'=>$head,'has_more'=>false));$rows=$wpdb->get_results($wpdb->prepare("SELECT id,kind,remote_id,action,created_at FROM $table WHERE id>%d AND id<=%d ORDER BY id LIMIT 100",$cursor,$head),ARRAY_A);$next=$rows?(int)end($rows)['id']:$head;return new WP_REST_Response(array('events'=>$rows,'cursor'=>$next,'head'=>$head,'has_more'=>$next<$head));}
}
add_action('before_delete_post',array('Nexo_CRM_Events','before_delete_post'),10,2);
add_action('before_woocommerce_init',function(){if(class_exists('Automattic\\WooCommerce\\Utilities\\FeaturesUtil')){\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables',__DIR__.'/nexo-crm-connector.php',true);}});
add_action('plugins_loaded',array('Nexo_CRM_Events','upgrade'));
add_action('rest_api_init',array('Nexo_CRM_Events','routes'));
foreach(array('woocommerce_new_product','woocommerce_update_product','woocommerce_new_product_variation','woocommerce_update_product_variation')as$hook)add_action($hook,array('Nexo_CRM_Events','product'));
add_action('woocommerce_before_delete_product_variation',array('Nexo_CRM_Events','product'));
add_action('woocommerce_delete_product',array('Nexo_CRM_Events','deleted_product'));
foreach(array('woocommerce_new_order','woocommerce_update_order','woocommerce_order_status_changed')as$hook)add_action($hook,array('Nexo_CRM_Events','order'));
foreach(array('woocommerce_delete_order','woocommerce_trash_order')as$hook)add_action($hook,array('Nexo_CRM_Events','deleted_order'));
foreach(array('woocommerce_created_customer','woocommerce_update_customer','profile_update')as$hook)add_action($hook,array('Nexo_CRM_Events','customer'));
add_action('delete_user',array('Nexo_CRM_Events','deleted_customer'));

add_action('rest_api_init',array('Nexo_CRM_Events','cart_routes'));
add_action('woocommerce_cart_updated',array('Nexo_CRM_Events','remember_cart'));
add_action('woocommerce_account_dashboard',array('Nexo_CRM_Events','preference_form'));
add_action('template_redirect',array('Nexo_CRM_Events','save_preference'));
