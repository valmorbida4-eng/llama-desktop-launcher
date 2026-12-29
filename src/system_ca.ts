'use strict';
const tls=require('node:tls');

// O Node só confia nas autoridades embutidas nele. Antivírus, proxy e rede de empresa que inspecionam HTTPS instalam a
// autoridade deles no sistema: sem ela, o launcher recusa o GitHub ("self signed certificate in certificate chain").
// Soma as autoridades em que o sistema já confia; a verificação do certificado continua ligada.
function trustSystem(api: any=tls): number {
  try {
    const current: string[]=api.getCACertificates('default'),known=new Set(current);
    const added=(api.getCACertificates('system') as string[]).filter(c=>!known.has(c));
    if(added.length)api.setDefaultCACertificates([...current,...added]);
    return added.length;
  } catch {return 0;}
}
const UNTRUSTED=new Set(['SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_GET_ISSUER_CERT','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','UNABLE_TO_VERIFY_LEAF_SIGNATURE']);
function explainTls(error: any,host: string): Error {
  if(!UNTRUSTED.has(error?.code))return error;
  return Object.assign(Error(`O certificado recebido de ${host} não é confiável neste computador (${error.code}). Um antivírus, proxy ou a rede pode estar inspecionando a conexão. Baixe pelo navegador ou peça ao responsável pela rede para instalar o certificado dela no sistema.`),{code:error.code});
}
module.exports={trustSystem,explainTls};
