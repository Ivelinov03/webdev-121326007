const fs=require('node:fs');
const pairs={'ink/paper':['#172b30','#f5f7f4'],'muted/paper':['#4e6268','#f5f7f4'],'white/accent':['#ffffff','#176b57'],'accent/pale':['#176b57','#e8f0ea'],'error/white':['#a32432','#ffffff'],'welcome/body':['#d1e2d7','#183f35']};
function luminance(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);}
const result=Object.fromEntries(Object.entries(pairs).map(([name,[a,b]])=>{const x=luminance(a),y=luminance(b);return [name,Number(((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2))];}));
fs.mkdirSync('docs/evidence',{recursive:true});fs.writeFileSync('docs/evidence/contrast.json',JSON.stringify(result,null,2));
for(const [name,ratio] of Object.entries(result)){console.log(`${name}: ${ratio}:1`);if(ratio<4.5)process.exitCode=1;}
