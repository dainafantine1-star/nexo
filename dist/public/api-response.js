export async function readApiResponse(response,path=''){
  const raw=await response.text();let result;
  try{result=JSON.parse(raw);}catch{throw unavailable(response,path);}
  if(!result||typeof result!=='object'||Array.isArray(result))throw unavailable(response,path);
  return result;
}
function unavailable(response,path){
  const service=path==='/api/login'?'O serviço de login':'O servidor do NexoCRM';
  const local=['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname||'');
  const missing=response.status===404;
  const message=missing?service+' não está disponível neste endereço. '+(local?'Abra INICIAR-NEXOCRM.cmd e use o endereço informado pelo aplicativo.':'A agência precisa verificar a publicação do sistema e a conexão com o servidor.'):'O servidor não enviou uma resposta válida. '+(response.status>=500?'Tente novamente em alguns instantes.':'Atualize a página e tente novamente.');
  const error=new Error(message);error.status=response.status;error.code='API_RESPONSE_INVALID';return error;
}
