const router = require('express').Router();
const {verify} = require('./csrf');
const {createFlow,validateFlow,exchangeCode,createGoogleAccounts} = require('../services/googleService');
const resolve = createGoogleAccounts(require('../data/googleData'));
const config = () => ({clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET,publicUrl:process.env.PUBLIC_URL?.replace(/\/$/,'')});
router.post('/api/google/start',verify,(req,res,next)=>{
  try {
    const {flow,url} = createFlow(req.body?.link === true ? 'link' : 'login',req.session.user,config());
    req.session.googleFlow = flow;
    req.session.save(err=>err?next(err):res.json({url}));
  } catch(e) {next(e);}
});
router.get('/auth/google/callback',async(req,res,next)=>{
  try {
    const flow=req.session.googleFlow;
    delete req.session.googleFlow;
    await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
    validateFlow(flow,req.query.state,req.session.user);
    const identity=await exchangeCode(req.query.code,flow,config());
    const user=await resolve(identity,req.session.user,flow.mode);
    await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
    req.session.user=user;
    await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
    res.redirect('/labs');
  } catch(e) {
    const message=e.expose ? e.message : 'Google sign-in failed. Please try again.';
    res.redirect((req.session.user ? '/labs' : '/login')+'?authError='+encodeURIComponent(message));
  }
});
module.exports=router;
