<?php
if (!defined('ABSPATH')) { exit; }
final class Nexo_CRM_Store {
 public static function routes(){
  register_rest_route('nexo-crm/v1','/design',array('methods'=>array('GET','POST'),'callback'=>array(__CLASS__,'design'),'permission_callback'=>array(__CLASS__,'permission')));
  register_rest_route('nexo-crm/v1','/design/preview',array('methods'=>'GET','callback'=>array(__CLASS__,'preview'),'permission_callback'=>array(__CLASS__,'permission')));
  register_rest_route('nexo-crm/v1','/deployment',array('methods'=>'GET','callback'=>array(__CLASS__,'deployment'),'permission_callback'=>array(__CLASS__,'permission')));
  register_rest_route('nexo-crm/v1','/media-upload',array('methods'=>'POST','callback'=>array(__CLASS__,'upload'),'permission_callback'=>array(__CLASS__,'permission')));
 }
 public static function permission($r){$allowed=Nexo_CRM_Connector::permission($r);if($allowed!==true)return $allowed;if(strpos($r->get_route(),'/media-upload')!==false&&current_user_can('upload_files'))return true;if(!current_user_can('manage_options'))return new WP_Error('nexo_admin','A implantação e a mídia exigem um usuário administrador dedicado e autorizado.',array('status'=>403));return true;}
 private static function state(){return get_option('nexo_crm_design_state',array('version'=>0,'draft'=>null,'live'=>null,'history'=>array(),'page_id'=>0));}
 private static function etag($s){return '"'.hash('sha256',wp_json_encode($s)).'"';}
 private static function sanitize($data){if(!is_array($data))return new WP_Error('nexo_design','Configuração inválida.',array('status'=>422));$color=isset($data['color'])?sanitize_hex_color($data['color']):'';$model=isset($data['model'])?$data['model']:'vitrine';if(!$color||!in_array($model,array('vitrine','catalogo','moda','hospitalar','ferramentas'),true))return new WP_Error('nexo_design','Cor ou modelo inválido.',array('status'=>422));$out=array('model'=>$model,'company'=>sanitize_text_field($data['company']??''),'tagline'=>sanitize_text_field($data['tagline']??''),'color'=>$color,'logo'=>absint($data['logo']??0),'banner'=>absint($data['banner']??0),'contact'=>sanitize_textarea_field($data['contact']??''),'sections'=>array());foreach(array('logo','banner')as$image){if($out[$image]&&!wp_attachment_is_image($out[$image]))return new WP_Error('nexo_image','Logotipo e banner precisam ser imagens existentes na biblioteca.',array('status'=>422));}if(!$out['company'])return new WP_Error('nexo_company','Informe o nome da empresa.',array('status'=>422));foreach(array_slice($data['sections']??array(),0,20)as$section){$type=$section['type']??'';if(!in_array($type,array('hero','products','text','categories','contact'),true))return new WP_Error('nexo_section','Seção inválida.',array('status'=>422));$out['sections'][]=array('type'=>$type,'title'=>sanitize_text_field($section['title']??''),'body'=>sanitize_textarea_field($section['body']??''),'category_ids'=>array_map('absint',$section['category_ids']??array()));}return$out;}
 private static function set_option($key,$value) {
  if(get_option($key)!==$value)update_option($key,$value,false);
  if(get_option($key)!==$value)throw new RuntimeException('Não foi possível persistir a configuração.');
 }
 private static function snapshot(){ $out=array();foreach(array('page_on_front','show_on_front','blogname','blogdescription','woocommerce_shop_page_id','woocommerce_cart_page_id','woocommerce_checkout_page_id','woocommerce_myaccount_page_id','nexo_crm_design_state')as$key)$out[$key]=get_option($key);return$out; }
 private static function publish($state,$next) {
  if(empty($state['draft']))return new WP_Error('nexo_draft','Salve um rascunho antes de publicar.',array('status'=>409));
  $history=array('live'=>$state['live'],'page_id'=>$state['page_id'],'page_on_front'=>get_option('page_on_front'),'show_on_front'=>get_option('show_on_front'),'company'=>get_option('blogname'),'tagline'=>get_option('blogdescription'),'at'=>gmdate('c'));
  $pages=array();
  foreach(array('shop'=>array('Loja','[products paginate="true"]'),'cart'=>array('Carrinho','[woocommerce_cart]'),'checkout'=>array('Finalizar compra','[woocommerce_checkout]'),'myaccount'=>array('Minha conta','[woocommerce_my_account]'))as$key=>$definition){
   if(wc_get_page_id($key)>0)continue;
   $id=wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>$definition[0],'post_content'=>$definition[1]),true);
   if(is_wp_error($id))return$id;
   update_post_meta($id,'_nexo_managed','1');$pages['woocommerce_'.$key.'_page_id']=$id;
  }
  // Prepare all pages before switching any live setting. Existing pages are preserved.
  $page=wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>$state['draft']['company'],'post_content'=>'[nexo_storefront]'),true);
  if(is_wp_error($page))return$page;
  update_post_meta($page,'_nexo_managed','1');
  $next['history'][]=$history;$next['history']=array_slice($next['history'],-10);
  $next['page_id']=$page;$next['live']=$state['draft'];
  foreach($pages as$key=>$value)self::set_option($key,$value);
  self::set_option('page_on_front',$page);self::set_option('show_on_front','page');self::set_option('blogname',$next['live']['company']);self::set_option('blogdescription',$next['live']['tagline']);
  return$next;
 }
 public static function design($r) {
  $state=self::state();
  if($r->get_method()==='GET'){$response=new WP_REST_Response($state,200);$response->header('ETag',self::etag($state));return$response;}
  return self::operation($r,function()use($r){
   global$wpdb;$lock='nexo_design_'.md5($wpdb->prefix);
   if((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,0)',$lock))!=='1')return new WP_Error('nexo_busy','Outra publicação está em andamento. Aguarde e atualize.',array('status'=>409));
   $snapshot=self::snapshot();
   try{
    $state=self::state();$params=$r->get_json_params();
    if($r->get_header('If-Match')!==self::etag($state))return new WP_REST_Response(array('message'=>'A configuração mudou. Reabra e revise.'),412);
    $action=$params['action']??'';$next=$state;
    if($action==='draft'){$draft=self::sanitize($params['design']??null);if(is_wp_error($draft))return$draft;$next['draft']=$draft;}
    elseif($action==='publish'){$next=self::publish($state,$next);if(is_wp_error($next))return$next;}
    elseif($action==='restore'){
     if(empty($state['history']))return new WP_Error('nexo_history','Não há versão anterior.',array('status'=>409));
     $old=array_pop($next['history']);$next['live']=$old['live'];$next['draft']=$old['live'];$next['page_id']=$old['page_id'];
     foreach(array('page_on_front','show_on_front')as$key)self::set_option($key,$old[$key]);self::set_option('blogname',$old['company']);self::set_option('blogdescription',$old['tagline']);
    }else return new WP_Error('nexo_action','Operação inválida.',array('status'=>422));
    $next['version']++;self::set_option('nexo_crm_design_state',$next);return new WP_REST_Response($next,200);
   }catch(Throwable$e){
    try{foreach($snapshot as$key=>$value)self::set_option($key,$value);}catch(Throwable$restore){throw new RuntimeException('Publicação incerta; revise as opções no WordPress.');}
    return new WP_Error('nexo_publish_failed','Publicação interrompida. A configuração anterior foi recuperada; páginas preparadas podem permanecer sem vínculo.',array('status'=>502));
   }finally{$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));}
  });
 }
 public static function operation($r,$callback){global$wpdb;$key=$r->get_header('Idempotency-Key');if(!preg_match('/^[a-f0-9-]{36}$/i',$key))return new WP_Error('nexo_key','Chave única ausente.',array('status'=>422));$table=$wpdb->prefix.'nexo_operations';$operation=hash('sha256',get_current_user_id().':'.$key);$fingerprint=hash('sha256',$r->get_route().':'.wp_json_encode($r->get_json_params()));$inserted=$wpdb->query($wpdb->prepare("INSERT IGNORE INTO $table(operation_key,fingerprint,user_id,state,created_at) VALUES(%s,%s,%d,'processing',%s)",$operation,$fingerprint,get_current_user_id(),current_time('mysql',true)));if($inserted!==1){$old=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE operation_key=%s",$operation),ARRAY_A);if(!$old||!hash_equals($old['fingerprint'],$fingerprint))return new WP_Error('nexo_conflict','Chave usada para outra operação.',array('status'=>409));if($old['state']==='done')return new WP_REST_Response(json_decode($old['response'],true),(int)$old['http_status']);return new WP_Error('nexo_uncertain','Operação pendente ou incerta. Confira o WordPress antes de repetir.',array('status'=>409));}$lock='nexo_write_'.md5($wpdb->prefix);$locked=false;try{$locked=(string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,0)',$lock))==='1';$result=$locked?$callback():new WP_Error('nexo_busy','Outra alteração do conector está em andamento.',array('status'=>409));if(is_wp_error($result))$result=new WP_REST_Response(array('code'=>$result->get_error_code(),'message'=>$result->get_error_message()),$result->get_error_data()['status']??500);$wpdb->update($table,array('state'=>'done','response'=>wp_json_encode($result->get_data()),'http_status'=>$result->get_status()),array('operation_key'=>$operation));return$result;}catch(Throwable$e){$wpdb->update($table,array('state'=>'uncertain'),array('operation_key'=>$operation));return new WP_Error('nexo_uncertain','Confira o resultado no WordPress antes de repetir.',array('status'=>502));}finally{if($locked)$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));}}
 public static function preview($r){return new WP_REST_Response(array('html'=>self::render(self::state()['draft'])));}
 public static function storefront(){return self::render(self::state()['live'],false);}
 private static function render($d,$standalone=true){if($d&&in_array($d['model'],array('moda','hospitalar','ferramentas'),true))return self::render_model($d,$standalone);if(!$d)return'<p>Loja ainda sem configuração publicada.</p>';$color=esc_attr($d['color']);$html='<style>.nexo-store.catalogo .hero{padding:20px}.nexo-store.catalogo h1{font-size:2rem}.nexo-store{--nexo-color:'.$color.';font-family:system-ui,sans-serif;color:#142e27;max-width:1200px;margin:auto;padding:24px}.nexo-store header{display:flex;align-items:center;justify-content:space-between;gap:20px}.nexo-store a{color:var(--nexo-color)}.nexo-store section{padding:40px 0}.nexo-store img{max-width:100%;height:auto}.nexo-store .logo{max-height:70px;width:auto}.nexo-store .hero{background:#eef5f1;border-radius:20px;padding:40px}.nexo-store h1{font-size:clamp(2rem,5vw,4rem)}.nexo-store .button{display:inline-block;background:var(--nexo-color);color:white;padding:14px 22px;border-radius:10px;text-decoration:none}.nexo-store .products{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px}@media(max-width:600px){.nexo-store{padding:16px}.nexo-store header{flex-wrap:wrap}.nexo-store .hero{padding:24px}}</style><main class="nexo-store '.esc_attr($d['model']).'"><header>'.($d['logo']?wp_get_attachment_image($d['logo'],'medium',false,array('class'=>'logo')):'<strong>'.esc_html($d['company']).'</strong>').'<nav><a href="'.esc_url(wc_get_cart_url()).'">Carrinho</a> · <a href="'.esc_url(wc_get_page_permalink('myaccount')).'">Minha conta e pedidos</a></nav></header>';foreach($d['sections']as$section){$html.='<section class="'.esc_attr($section['type']==='hero'?'hero':'section').'"><h2>'.esc_html($section['title']).'</h2>';if($section['type']==='hero'){$html.='<p>'.nl2br(esc_html($section['body'])).'</p>'.($d['banner']?wp_get_attachment_image($d['banner'],'large'):'').'<a class="button" href="'.esc_url(wc_get_page_permalink('shop')).'">Conhecer produtos</a>';}
 elseif($section['type']==='products')$html.=do_shortcode('[products limit="12" columns="4" orderby="date"]');elseif($section['type']==='categories')$html.=do_shortcode('[product_categories number="12" columns="4"]');elseif($section['type']==='contact')$html.='<p>'.nl2br(esc_html($d['contact'])).'</p>';else$html.='<p>'.nl2br(esc_html($section['body'])).'</p>';$html.='</section>';}$html.='</main>';return$standalone?'<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.esc_html($d['company']).'</title></head><body>'.$html.'</body></html>':$html;}
 private static function render_model($d,$standalone){
  $model=$d['model'];$color=esc_attr($d['color']);$company=esc_html($d['company']);$shop=esc_url(wc_get_page_permalink('shop'));
  $css=file_get_contents(__DIR__.'/store-layouts.css');
  $html='<style>'.$css.'.nexo-layout{--layout-accent:'.$color.'}</style><div class="nexo-layout theme-'.esc_attr($model).'"><div class="nexo-announcement">'.esc_html($d['tagline']).'</div><header class="nexo-header"><a class="nexo-wordmark" href="'.esc_url(home_url('/')).'">'.($d['logo']?wp_get_attachment_image($d['logo'],'medium',false,array('class'=>'nexo-logo')):$company).'</a><nav aria-label="Navegação da loja"><a href="'.$shop.'">Produtos</a><a href="'.esc_url(wc_get_cart_url()).'">Carrinho</a><a href="'.esc_url(wc_get_page_permalink('myaccount')).'">Minha conta e pedidos</a></nav></header><form class="nexo-search" role="search" method="get" action="'.esc_url(home_url('/')).'"><label for="nexo-product-query">Buscar produtos</label><input id="nexo-product-query" type="search" name="s" placeholder="O que você procura?"><input type="hidden" name="post_type" value="product"><button type="submit">Buscar</button></form><main>';
  foreach($d['sections']as$s){$title=esc_html($s['title']);$body=nl2br(esc_html($s['body']));
   if($s['type']==='hero'){$html.='<section class="nexo-hero"><div><span class="nexo-eyebrow">'.$company.'</span><h1>'.$title.'</h1><p>'.$body.'</p><a class="nexo-button" href="'.$shop.'">Explorar produtos</a></div><div class="nexo-hero-media">'.($d['banner']?wp_get_attachment_image($d['banner'],'large'):'<span class="nexo-brand-art">'.$company.'</span>').'</div></section>';continue;}
   $html.='<section class="nexo-section"><h2>'.$title.'</h2>';
   if($s['type']==='products')$html.=do_shortcode('[products limit="12" columns="3" orderby="date"]');
   elseif($s['type']==='categories')$html.=do_shortcode('[product_categories number="12" columns="3"]');
   elseif($s['type']==='contact')$html.='<p>'.nl2br(esc_html($d['contact'])).'</p>';
   else$html.='<p>'.$body.'</p>';
   $html.='</section>';
  }
  $html.='</main><footer class="nexo-footer"><strong>'.$company.'</strong><p>'.esc_html($d['tagline']).'</p><nav><a href="'.$shop.'">Produtos</a><a href="'.esc_url(wc_get_cart_url()).'">Carrinho</a><a href="'.esc_url(wc_get_page_permalink('myaccount')).'">Minha conta</a></nav></footer></div>';
  return$standalone?'<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.$company.'</title></head><body>'.$html.'</body></html>':$html;
 }
 public static function deployment($r){$gateways=WC()->payment_gateways()->payment_gateways();$payments=array();foreach($gateways as$id=>$g)$payments[]=array('id'=>$id,'title'=>$g->title,'enabled'=>$g->enabled==='yes');return new WP_REST_Response(array('https'=>is_ssl(),'home_url'=>home_url('/'),'myaccount_url'=>wc_get_page_permalink('myaccount'),'checkout_url'=>wc_get_checkout_url(),'cart_url'=>wc_get_cart_url(),'pages'=>array('shop'=>wc_get_page_id('shop'),'cart'=>wc_get_page_id('cart'),'checkout'=>wc_get_page_id('checkout'),'myaccount'=>wc_get_page_id('myaccount')),'gateways'=>$payments,'shipping_zones'=>count(WC_Shipping_Zones::get_zones()),'design_published'=>!empty(self::state()['live']),'wordpress_backup'=>'Configure e teste o backup na hospedagem; o backup Nexo não inclui WordPress.'),200);}
 public static function upload($r){return self::operation($r,function()use($r){$p=$r->get_json_params();$mime=$p['mime']??'';$name=sanitize_file_name($p['name']??'');$raw=base64_decode($p['base64']??'',true);if(!$raw||strlen($raw)>5000000||!in_array($mime,array('image/jpeg','image/png','image/webp'),true))return new WP_Error('nexo_upload','Imagem inválida ou maior que 5 MB.',array('status'=>422));$info=@getimagesizefromstring($raw);if(!$info||$info['mime']!==$mime)return new WP_Error('nexo_upload','Conteúdo não corresponde ao tipo informado.',array('status'=>422));$uploaded=wp_upload_bits($name,null,$raw);if($uploaded['error'])return new WP_Error('nexo_upload','A hospedagem recusou o arquivo.',array('status'=>502));$id=wp_insert_attachment(array('post_mime_type'=>$mime,'post_title'=>sanitize_text_field(pathinfo($name,PATHINFO_FILENAME)),'post_status'=>'inherit'),$uploaded['file'],0,true);if(is_wp_error($id))return$id;require_once ABSPATH.'wp-admin/includes/image.php';wp_update_attachment_metadata($id,wp_generate_attachment_metadata($id,$uploaded['file']));return new WP_REST_Response(array('id'=>$id,'source_url'=>wp_get_attachment_url($id)),201);});}
}
add_action('rest_api_init',array('Nexo_CRM_Store','routes'));
add_shortcode('nexo_storefront',array('Nexo_CRM_Store','storefront'));
