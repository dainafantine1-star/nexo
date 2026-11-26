<?php
if(!defined('ABSPATH')){exit;}
final class Nexo_CRM_Configuration {
 public static function routes(){register_rest_route('nexo-crm/v1','/inventory',array('methods'=>'GET','callback'=>array(__CLASS__,'inventory'),'permission_callback'=>array('Nexo_CRM_Connector','permission')));register_rest_route('nexo-crm/v1','/configuration',array('methods'=>array('GET','POST'),'callback'=>array(__CLASS__,'handle'),'permission_callback'=>array('Nexo_CRM_Store','permission')));}
 public static function inventory($r){$type=(string)($r->get_param('type')??'lowstock');$page=max(1,absint($r->get_param('page')??1));if(!in_array($type,array('lowstock','outofstock'),true))return new WP_Error('nexo_stock_type','Tipo de alerta inválido.',array('status'=>422));$call=new WP_REST_Request('GET','/wc-analytics/reports/stock');$call->set_query_params(array('type'=>$type,'page'=>$page,'per_page'=>25,'orderby'=>'id','order'=>'asc'));return rest_do_request($call);}
 private static function route($resource){return preg_match('#^(?:payment_gateways(?:/[a-zA-Z0-9_-]+)?|shipping/zones(?:/[0-9]+(?:/locations|/methods(?:/[0-9]+)?)?)?)$#',$resource)?'/wc/v3/'.$resource:false;}
 private static function call($route,$method,$data=array()){$r=new WP_REST_Request($method,$route);if($method==='GET')$r->set_query_params(array('per_page'=>100));else{$r->set_body_params($data);$r->set_header('Content-Type','application/json');$r->set_body(wp_json_encode($data));}return rest_do_request($r);}
 public static function safe_settings($value){
  if(!is_array($value))return$value;
  $public=array('enabled','title','description','instructions','testmode','sandbox','tax_status','cost','no_class_cost','type','min_amount','requires','ignore_discounts');
  if(isset($value['settings'])&&is_array($value['settings']))foreach($value['settings']as$id=>&$setting){if(!is_array($setting))continue;$secret=!in_array($id,$public,true)||($setting['type']??'')==='password';if($secret){$setting['configured']=isset($setting['value'])&&$setting['value']!=='';$setting['secret']=true;$setting['value']='';$setting['default']='';unset($setting['placeholder'],$setting['options']);}}unset($setting);
  foreach($value as$key=>$item)if($key!=='settings'&&is_array($item))$value[$key]=self::safe_settings($item);
  return$value;
 }
 private static function notification_data(){ $items=array();foreach(WC()->mailer()->get_emails()as$email)$items[]=array('id'=>$email->id,'title'=>$email->get_title(),'enabled'=>$email->is_enabled());return$items; }
 public static function handle($r){
  $p=$r->get_method()==='GET'?$r->get_query_params():$r->get_json_params();$resource=(string)($p['resource']??'');$notifications=$resource==='notifications';$route=self::route($resource);if(!$route&&!$notifications)return new WP_Error('nexo_resource','Recurso de configuração inválido.',array('status'=>422));
  $current=$notifications?new WP_REST_Response(self::notification_data()):self::call($route,'GET');if($current->get_status()>=400)return$current;$raw=$current->get_data();$etag='"'.hash('sha256',wp_json_encode($raw)).'"';
  if($r->get_method()==='GET'){$out=new WP_REST_Response(self::safe_settings($raw));$out->header('ETag',$etag);return$out;}
  return Nexo_CRM_Store::operation($r,function()use($r,$p,$route,$notifications){
   $fresh=$notifications?new WP_REST_Response(self::notification_data()):self::call($route,'GET');if($fresh->get_status()>=400)return$fresh;$etag='"'.hash('sha256',wp_json_encode($fresh->get_data())).'"';
   if($r->get_header('If-Match')!==$etag)return new WP_REST_Response(array('message'=>'A configuração mudou. Reabra antes de salvar.'),412);
   $method=$p['method']??'PUT';$data=$p['data']??array();if(!in_array($method,array('POST','PUT','DELETE'),true)||!is_array($data))return new WP_Error('nexo_method','Operação inválida.',array('status'=>422));
   if($notifications){foreach(WC()->mailer()->get_emails()as$email)if($email->id===($data['id']??'')){if(!isset($data['enabled'])||!is_bool($data['enabled']))return new WP_Error('nexo_notification','Informe o estado da notificação.',array('status'=>422));$settings=$email->settings;$settings['enabled']=$data['enabled']?'yes':'no';update_option($email->get_option_key(),$settings);if(get_option($email->get_option_key())!==$settings)return new WP_Error('nexo_notification_save','Não foi possível confirmar a configuração de notificação.',array('status'=>502));return new WP_REST_Response(array('id'=>$email->id,'enabled'=>$data['enabled']));}return new WP_Error('nexo_notification','Notificação não encontrada.',array('status'=>404));}
   if(isset($data['settings'])){if(!is_array($data['settings']))return new WP_Error('nexo_settings','Configuração inválida.',array('status'=>422));foreach($data['settings']as$key=>$value)if($value===''||$value===null)unset($data['settings'][$key]);}
   $result=self::call($route,$method,$data);$out=new WP_REST_Response(self::safe_settings($result->get_data()),$result->get_status());return$out;
  });
 }
}
add_action('rest_api_init',array('Nexo_CRM_Configuration','routes'));
