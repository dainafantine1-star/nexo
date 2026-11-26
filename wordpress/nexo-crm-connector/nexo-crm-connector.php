<?php
/**
 * Plugin Name: NexoCRM Connector
 * Description: Integração autorizada de conteúdo e WooCommerce com o painel NexoCRM.
 * Version: 1.2.0
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * Author: NexoCRM
 * License: GPL-2.0-or-later
 * Text Domain: nexo-crm
 */
if (!defined('ABSPATH')) { exit; }
final class Nexo_CRM_Connector {
    const VERSION = '1.2.0';
    const NS = 'nexo-crm/v1';
    public static function activate() {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $table = $wpdb->prefix . 'nexo_operations';
        $charset = $wpdb->get_charset_collate();
        dbDelta("CREATE TABLE $table (
            operation_key varchar(64) NOT NULL,
            fingerprint varchar(64) NOT NULL,
            user_id bigint(20) unsigned NOT NULL,
            state varchar(20) NOT NULL,
            response longtext NULL,
            http_status int NOT NULL DEFAULT 0,
            created_at datetime NOT NULL,
            PRIMARY KEY  (operation_key)
        ) $charset;");
        if (!get_option('nexo_crm_site_id')) { add_option('nexo_crm_site_id', wp_generate_uuid4(), '', false); }
        add_option('nexo_crm_permissions', array('enabled'=>false, 'commerce'=>true, 'content'=>false), '', false);
    }
    public static function permission($request) {
        if (!is_ssl()) { return new WP_Error('nexo_https', 'A conexão exige HTTPS.', array('status'=>403)); }
        if (!is_user_logged_in()) { return new WP_Error('nexo_auth', 'Autenticação necessária.', array('status'=>401)); }
        $permissions = get_option('nexo_crm_permissions', array());
        if (empty($permissions['enabled'])) { return new WP_Error('nexo_disabled', 'O dono desativou a conexão NexoCRM.', array('status'=>403)); }
        $content = strpos($request->get_route(), '/content/') !== false;
        if ($content) {
            if (empty($permissions['content']) || !current_user_can('edit_posts')) { return new WP_Error('nexo_forbidden', 'Conteúdo não autorizado.', array('status'=>403)); }
        } elseif (empty($permissions['commerce']) || !current_user_can('manage_woocommerce')) {
            return new WP_Error('nexo_forbidden', 'Gerenciamento da loja não autorizado.', array('status'=>403));
        }
        return true;
    }
    public static function routes() {
        register_rest_route(self::NS,'/operations/(?P<key>[a-f0-9-]{36})',array('methods'=>'GET','callback'=>array(__CLASS__,'operation_status'),'permission_callback'=>array(__CLASS__,'permission')));
        register_rest_route(self::NS, '/site', array('methods'=>'GET','callback'=>array(__CLASS__,'site'),'permission_callback'=>array(__CLASS__,'permission')));
        register_rest_route(self::NS, '/commerce/(?P<resource>products|orders|customers|coupons)(?P<suffix>(?:/categories(?:/[0-9]+)?|(?:/[0-9]+)?(?:/(?:variations|notes|refunds)(?:/[0-9]+)?)?))', array('methods'=>array('GET','POST','PUT','DELETE'),'callback'=>array(__CLASS__,'proxy'),'permission_callback'=>array(__CLASS__,'permission')));
        register_rest_route(self::NS, '/content/(?P<resource>posts|pages|media|categories|tags)(?P<suffix>(?:/[0-9]+)?)', array('methods'=>array('GET','POST','PUT','DELETE'),'callback'=>array(__CLASS__,'proxy'),'permission_callback'=>array(__CLASS__,'permission')));
    }
    public static function operation_status($request){global$wpdb;$key=hash('sha256',get_current_user_id().':'.$request['key']);$table=$wpdb->prefix.'nexo_operations';$row=$wpdb->get_row($wpdb->prepare("SELECT state,response,http_status FROM $table WHERE operation_key=%s",$key),ARRAY_A);if(!$row)return new WP_Error('nexo_operation_missing','Operação não encontrada para o usuário desta conexão.',array('status'=>404));return new WP_REST_Response(array('state'=>$row['state'],'http_status'=>(int)$row['http_status'],'data'=>$row['state']==='done'?json_decode($row['response'],true):null));}
    public static function site($request) {
        if (!class_exists('WooCommerce') || !function_exists('wc_get_order_statuses')) { return new WP_Error('nexo_woocommerce', 'Instale e ative o WooCommerce.', array('status'=>409)); }
        $statuses = array(); foreach (wc_get_order_statuses() as $key=>$label) { $statuses[substr($key,3)] = $label; }
        return new WP_REST_Response(array('site_id'=>get_option('nexo_crm_site_id'),'site_url'=>home_url('/'),'name'=>get_bloginfo('name'),'plugin_version'=>self::VERSION,'capabilities'=>array('incremental'=>(int)get_option('nexo_crm_events_schema',0)>=1,'identified_carts'=>(int)get_option('nexo_crm_events_schema',0)>=2),'wordpress_version'=>get_bloginfo('version'),'woocommerce_version'=>WC_VERSION,'currency'=>get_woocommerce_currency(),'price_decimals'=>wc_get_price_decimals(),'timezone'=>wp_timezone_string(),'order_statuses'=>$statuses,'permissions'=>get_option('nexo_crm_permissions')),200);
    }
    private static function dispatch($route, $method, $params) {
        $call = new WP_REST_Request($method, $route);
        $call->set_query_params(array());
        if ($method === 'GET') { $call->set_query_params($params); } else { $call->set_body_params($params);$call->set_header('Content-Type','application/json');$call->set_body(wp_json_encode($params)); }
        return rest_do_request($call);
    }
    public static function proxy($request) {
        global $wpdb;
        $resource = (string)$request['resource']; $suffix = (string)$request['suffix']; $method = $request->get_method();
        $content = strpos($request->get_route(), '/content/') !== false;
        if (!$content && !class_exists('WooCommerce')) { return new WP_Error('nexo_woocommerce','WooCommerce não está ativo.',array('status'=>409)); }
        $route = ($content ? '/wp/v2/' : '/wc/v3/') . $resource . $suffix;
        if ($method === 'DELETE' && $resource === 'orders') { return new WP_Error('nexo_preserve','Cancele o pedido para preservar o histórico financeiro.',array('status'=>405)); }
        if (($resource === 'products' && $suffix && !preg_match('#^(?:/[0-9]+(?:/variations(?:/[0-9]+)?)?|/categories(?:/[0-9]+)?)$#',$suffix)) || ($resource === 'orders' && $suffix && !preg_match('#^/[0-9]+(?:/(?:notes|refunds)(?:/[0-9]+)?)?$#',$suffix))) { return new WP_Error('nexo_route','Operação indisponível.',array('status'=>404)); }
        $params = $method==='GET' ? $request->get_query_params() : $request->get_json_params();
        if (!is_array($params)) { $params = array(); }
        foreach (array('resource','suffix','_method','_envelope','_embed','context','consumer_key','consumer_secret') as $blocked) { unset($params[$blocked]); }
        if ($method==='GET') { $params['context']='edit'; $params['per_page']=min(100,max(1,isset($params['per_page'])?(int)$params['per_page']:50)); }
        if ($method==='DELETE') { $params['force']=false; }
        if($resource==='orders'&&preg_match('#^(?:/[0-9]+)?$#',$suffix)){foreach(array('date_paid','date_paid_gmt','transaction_id','date_completed','date_completed_gmt')as$field)if(array_key_exists($field,$params))return new WP_Error('nexo_payment','Campos financeiros vêm do provedor.',array('status'=>422));if(isset($params['status'])&&($method==='POST'?$params['status']!=='pending':$params['status']!=='cancelled'))return new WP_Error('nexo_payment','Use o andamento operacional; estados financeiros vêm do provedor.',array('status'=>422));}
        if ($resource==='orders' && !empty($params['set_paid'])) { return new WP_Error('nexo_payment','Confirme pagamentos pelo provedor da loja.',array('status'=>422)); }
        if ($method==='GET') {
            $result = self::dispatch($route,$method,$params); $data=$result->get_data();
            $result->header('ETag','"'.hash('sha256',wp_json_encode($data)).'"'); return $result;
        }
        $key=(string)$request->get_header('Idempotency-Key');
        if (!preg_match('/^[a-f0-9-]{36}$/i',$key)) { return new WP_Error('nexo_key','Chave única da operação ausente.',array('status'=>422)); }
        $user=get_current_user_id();$operation=hash('sha256',$user.':'.$key);$fingerprint=hash('sha256',$method.':'.$route.':'.wp_json_encode($params));$table=$wpdb->prefix.'nexo_operations';
        $inserted=$wpdb->query($wpdb->prepare("INSERT IGNORE INTO $table (operation_key,fingerprint,user_id,state,created_at) VALUES (%s,%s,%d,'processing',%s)",$operation,$fingerprint,$user,current_time('mysql',true)));
        if ($inserted !== 1) {
            $previous=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE operation_key=%s",$operation),ARRAY_A);
            if (!$previous || !hash_equals($previous['fingerprint'],$fingerprint)) { return new WP_Error('nexo_conflict','Esta chave já foi usada para outra operação.',array('status'=>409)); }
            if ($previous['state']==='done') { $saved=json_decode($previous['response'],true);return new WP_REST_Response($saved,(int)$previous['http_status']); }
            return new WP_Error('nexo_pending','Operação em andamento ou com resultado incerto. Confira o pedido antes de repetir.',array('status'=>409));
        }
        $lock='nexo_write_'.md5($wpdb->prefix);$locked=false;
        try {
            $locked=(string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,0)',$lock))==='1';
            if(!$locked){$data=array('code'=>'nexo_busy','message'=>'Outra alteração do conector está em andamento. Atualize e tente novamente.');$wpdb->update($table,array('state'=>'done','response'=>wp_json_encode($data),'http_status'=>409),array('operation_key'=>$operation));return new WP_REST_Response($data,409);}
            $expected=(string)$request->get_header('If-Match');
            $refund_change=$method==='POST'&&$resource==='orders'&&preg_match('#^/[0-9]+/refunds$#',$suffix)&&!empty($params['line_items']);
            if ($refund_change || ($method==='PUT'||$method==='DELETE') && preg_match('#^/(?:[0-9]+(?:/variations/[0-9]+)?|categories/[0-9]+)$#',$suffix)) {
                if (!$expected) { $result=new WP_REST_Response(array('code'=>'nexo_revision','message'=>'Revise a versão atual antes de alterar.'),428); }
                else { $revision_route=$refund_change?preg_replace('#/refunds$#','',$route):$route;$current=self::dispatch($revision_route,'GET',array('context'=>'edit')); $actual='"'.hash('sha256',wp_json_encode($current->get_data())).'"';if($resource==='orders'&&($params['status']??'')==='cancelled'){$value=$current->get_data();if(!empty($value['date_paid'])||!empty($value['date_paid_gmt'])||!in_array($value['status']??'',array('pending','on-hold','failed'),true)){$result=new WP_REST_Response(array('message'=>'O pedido foi pago ou mudou de situação. Use devolução/reembolso.'),409);$wpdb->update($table,array('state'=>'done','response'=>wp_json_encode($result->get_data()),'http_status'=>409),array('operation_key'=>$operation));return$result;}}
                    $result=$current->get_status()>=400 ? $current : (!hash_equals($actual,$expected) ? new WP_REST_Response(array('code'=>'nexo_stale','message'=>'O registro mudou no site. Abra novamente e revise.'),412) : self::dispatch($route,$method,$params)); }
            } else { $result=self::dispatch($route,$method,$params); }
            $data=$result->get_data();$status=$result->get_status();
            $wpdb->update($table,array('state'=>'done','response'=>wp_json_encode($data),'http_status'=>$status),array('operation_key'=>$operation));
            if (function_exists('wc_get_logger')) { wc_get_logger()->info('Operação remota NexoCRM',array('source'=>'nexo-crm','actor'=>$user,'method'=>$method,'resource'=>$resource,'status'=>$status,'operation'=>$key)); }
            return $result;
        } catch (Throwable $error) {
            $wpdb->update($table,array('state'=>'uncertain'),array('operation_key'=>$operation));
            return new WP_Error('nexo_uncertain','A operação pode ter sido recebida. Confira o site antes de tentar novamente.',array('status'=>502));
        } finally {if($locked)$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));}
    }
    public static function menu() { add_options_page('NexoCRM','NexoCRM','manage_options','nexo-crm',array(__CLASS__,'settings')); }
    public static function settings() {
        if (!current_user_can('manage_options')) { return; }
        if (isset($_POST['nexo_save'])) {
            check_admin_referer('nexo_crm_settings');
            update_option('nexo_crm_permissions',array('enabled'=>!empty($_POST['enabled']),'commerce'=>!empty($_POST['commerce']),'content'=>!empty($_POST['content'])));
            echo '<div class="notice notice-success"><p>Permissões atualizadas.</p></div>';
        }
        $settings=get_option('nexo_crm_permissions',array());
        echo '<div class="wrap"><h1>NexoCRM Connector</h1><p>Conecte este site ao ambiente correto no NexoCRM. HTTPS é obrigatório.</p><p><strong>Identificador do site:</strong> <code>'.esc_html(get_option('nexo_crm_site_id')).'</code></p><form method="post">';
        wp_nonce_field('nexo_crm_settings');
        foreach (array('enabled'=>'Habilitar conexão NexoCRM','commerce'=>'Permitir gerenciamento do WooCommerce','content'=>'Permitir gerenciamento de conteúdo') as $key=>$label) { echo '<p><label><input type="checkbox" name="'.esc_attr($key).'" value="1" '.checked(!empty($settings[$key]),true,false).'> '.esc_html($label).'</label></p>'; }
        submit_button('Salvar permissões','primary','nexo_save');
        echo '</form><h2>Como conectar</h2><ol><li>Use um usuário dedicado com as permissões de gerente da loja.</li><li>Em Usuários → Perfil, crie uma Senha de aplicação exclusiva para NexoCRM.</li><li>No NexoCRM, abra o cliente correto → WordPress e informe o endereço HTTPS, usuário e senha de aplicação.</li></ol><p>Para revogar o acesso, desative a conexão acima e revogue a senha de aplicação no perfil do usuário. Não envie senhas por mensagens.</p><p>Pedidos e pagamentos seguem as regras do WooCommerce e dos gateways instalados. Atualizações de plugins, restauração e controle da hospedagem não fazem parte deste conector de comércio.</p></div>';
    }
}
register_activation_hook(__FILE__,array('Nexo_CRM_Connector','activate'));
add_action('rest_api_init',array('Nexo_CRM_Connector','routes'));
add_action('admin_menu',array('Nexo_CRM_Connector','menu'));

require_once __DIR__.'/includes-store.php';

require_once __DIR__.'/includes-events.php';

require_once __DIR__.'/includes-configuration.php';
