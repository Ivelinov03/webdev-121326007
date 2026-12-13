const crypto = require('node:crypto');
const { AppError, requireUser } = require('./errors');
function createFlow(mode, user, config) {
  if (mode === 'link') requireUser(user);
  if (!config.clientId || !config.clientSecret || !config.publicUrl) throw new AppError(503,'Google sign-in is not configured');
  const flow = {mode,userId:user?.id,state:crypto.randomBytes(32).toString('hex'),nonce:crypto.randomBytes(32).toString('hex'),verifier:crypto.randomBytes(32).toString('base64url'),created:Date.now()};
  const params = new URLSearchParams({client_id:config.clientId,redirect_uri:config.publicUrl+'/auth/google/callback',response_type:'code',scope:'openid email',state:flow.state,nonce:flow.nonce,code_challenge:crypto.createHash('sha256').update(flow.verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'});
  return {flow,url:'https://accounts.google.com/o/oauth2/v2/auth?'+params};
}
function validateFlow(flow, state, user, now=Date.now()) {
  if (!flow || typeof state !== 'string' || state !== flow.state || now-flow.created > 600000 || now<flow.created) throw new AppError(400,'Google sign-in expired. Please try again.');
  if (flow.mode === 'link' && (!user || user.id !== flow.userId)) throw new AppError(401,'Unauthorized');
}
let keys;
async function exchangeCode(code, flow, config) {
  if (typeof code !== 'string' || !code) throw new AppError(400,'Google sign-in was cancelled');
  const response = await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.publicUrl+'/auth/google/callback',grant_type:'authorization_code',code_verifier:flow.verifier})});
  if(!response.ok) throw new AppError(502,'Google sign-in failed');
  const tokens = await response.json();
  const {createRemoteJWKSet,jwtVerify} = await import('jose');
  keys ||= createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
  const {payload} = await jwtVerify(tokens.id_token,keys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:config.clientId,algorithms:['RS256']});
  if(payload.nonce !== flow.nonce) throw new AppError(400,'Google sign-in failed');
  return payload;
}
function createGoogleAccounts(data) {
  return async (identity, user, mode) => {
    if (!identity || typeof identity.sub !== 'string' || !identity.sub || identity.email_verified !== true || typeof identity.email !== 'string' || !identity.email.includes('@')) throw new AppError(403,'A verified Google email is required');
    const email = identity.email.toLowerCase();
    if(mode === 'link') { requireUser(user); if(email !== user.email.toLowerCase()) throw new AppError(403,'Use the Google account matching your local email'); }
    try { return await data.resolveGoogle(identity.sub,email,mode === 'link' ? user.id : null); }
    catch(e) { if(e.code === '23505') throw new AppError(409,'This Google account is already linked'); throw e; }
  };
}
module.exports = { createFlow, validateFlow, exchangeCode, createGoogleAccounts };
