const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),os=require('node:os')
const port=Number(process.env.PORT||8080),rooms=new Map(),html=Buffer.concat([0,1,2,3].map(i=>fs.readFileSync(__dirname+'/docs/game'+i+'.bin')))
const sprint=[[0,0],[120,0],[120,-240],[-120,-240],[-120,120],[0,120]]
const harbor=[[0,120],[120,120],[240,120],[240,0],[240,-120],[120,-120],[0,-120],[-120,-120],[-120,0],[-120,120],[-120,240],[0,240]]
const courses=[sprint,harbor,[[0,120],[0,0],[120,0],[120,-120],[240,-120],[240,-240],[120,-240],[0,-240],[-120,-240],[-240,-240],[-240,-120],[-240,0],[-120,0],[-120,120],[-240,120],[-240,240],[-120,240],[0,240],[120,240],[240,240],[240,120],[120,120],[0,120],[0,0],[0,-120]]]
const roads=Array.from({length:100},(_,i)=>({
 length:2500+Math.round((100*i+7500*(i/99)**2+100*i/99)/10)*10,
 checkpoints:25+Math.round(75*i/99)
}))
function sweep(){
 for(const [code,r] of rooms){
  for(const [token,p] of r.members)if(Date.now()-p.seen>30000)r.members.delete(token)
  if(!r.members.size)rooms.delete(code)
 }
}
setInterval(sweep,5000).unref()
const memberFiles=new WeakMap()
function game(b){
 let {action,code,token}=b
 let now=Date.now()
 let session=sessions.get(b.account)
 if(b.account&&(!session||session.exp<now))return {error:'Please sign in again'}
 if(action==='create'&&b.privateRoom&&!session)return {error:'Sign in to create this room'}
 if(action==='create'){
  if(rooms.size>=100)return {error:'Server full'}
  do{code=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code))
  rooms.set(code,{track:b.roadReady?3:0,privateRoom:!!b.privateRoom,members:new Map(),start:0,winner:'',podium:[],end:0,done:false})
 }
 let r=rooms.get(code)
 if(!r)return {error:'Room not found or expired'}
 let m=r.members
 if(action==='join'||action==='create'){
  if(r.privateRoom&&!session)return {error:'Sign in to join this room'}
  if(session&&[...m.values()].some(q=>memberFiles.get(q)===session.file))return {error:'That account is already in this room'}
  let record=session?JSON.parse(fs.readFileSync(session.file,'utf8')):null
  if(m.size>=5)return {error:'Room full · 5 drivers'}
  if(r.start&&!r.done)return {error:'Sprint in progress'}
  token=crypto.randomBytes(18).toString('hex')
  let slot=[0,1,2,3,4].find(i=>![...m.values()].some(p=>p.slot===i))
  m.set(token,{slot,stake:0,place:0,seen:now,member:!!session,wins:record?.wins||0,finishes:record?.finishes||0,name:String(record?.name||b.name||'Driver').slice(0,18),color:/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#ef3344',X:slot%2?3:-3,Z:222-Math.floor(slot/2)*8,a:0,gate:0})
 }
 let p=m.get(token)
 if(session&&(action==='join'||action==='create'))memberFiles.set(p,session.file)
 if(!p)return {error:'Session expired'}
 if(action==='leave'){m.delete(token);if(!m.size)rooms.delete(code);return {}}
 p.seen=now
 let host=m.keys().next().value===token
 if(action==='stake'&&(!r.start||r.done)&&[0,250,500,1000].includes(b.bet))p.stake=b.bet
 if(host&&(!r.start||r.done)&&['track','race'].includes(action)&&Number.isInteger(b.track)&&b.track>=0&&b.track<3+roads.length)r.track=b.track
 const road=roads[r.track-3],route=courses[r.track]||[]
 if(action==='race'&&host&&m.size>1&&(!r.start||r.done)){
  r.start=now+5000;r.end=r.start+(road?Math.max(240000,road.length*65):[180000,240000,420000][r.track]);r.winner='';r.podium=[];r.done=false
  for(let q of m.values()){
   q.metres=0;q.lane=[0,-.95,.95,-.48,.48][q.slot];q.bet=q.stake;q.stake=0;q.place=q.gate=0;q.X=q.slot%2?3:-3;q.Z=222-Math.floor(q.slot/2)*8;q.a=0
  }
 }
 if(action==='stop'&&host&&r.start)r.done=true
 if(r.start&&now>=r.end)r.done=true
 const onRoad=road&&r.start&&!r.done
 if(onRoad&&action==='sync'&&b.start===r.start&&now>=r.start&&!p.place&&Number.isFinite(b.metres)&&Number.isFinite(b.lane)){
  p.metres=Math.min(road.length,Math.max(0,b.metres))
  p.lane=Math.min(1.08,Math.max(-1.08,b.lane))
  p.gate=Math.min(road.checkpoints,Math.floor(p.metres*(road.checkpoints+1)/road.length+1e-8))
 }
 if(action==='sync'&&(!r.start||r.done||b.start===r.start&&now>=r.start)&&(onRoad||([b.X,b.Z,b.a].every(Number.isFinite)&&Math.max(Math.abs(b.X),Math.abs(b.Z))<3200))){
  if(!onRoad)Object.assign(p,{X:b.X,Z:b.Z,a:b.a})
  if(r.start&&!r.done&&!p.place){
   let [x,z]=route[p.gate]||[]
   if(onRoad?p.metres>=road.length:(Math.hypot(p.X-x,p.Z-z)<16&&++p.gate===route.length)){
    p.place=r.podium.length+1
    let file=memberFiles.get(p)
    if(file){
     let record=JSON.parse(fs.readFileSync(file,'utf8'))
     record.finishes=p.finishes=(record.finishes||0)+1
     record.wins=p.wins=(record.wins||0)+Number(p.place===1)
     fs.writeFileSync(file+'.tmp',JSON.stringify(record),{mode:0o600})
     fs.renameSync(file+'.tmp',file)
    }
    r.podium.push({name:p.name,slot:p.slot,place:p.place,time:now-r.start})
    if(p.place===1){r.winner=p.name;r.end=Math.min(r.end,now+45000)}
   }
  }
 }
 if(r.start&&[...m.values()].every(q=>q.place))r.done=true
 return {road,track:r.track,privateRoom:r.privateRoom,token,code,host,slot:p.slot,start:r.start,now,winner:r.winner,route,podium:r.podium,done:r.done,end:r.end,players:[...m.values()].map(({seen,...v})=>v)}
}
const path=require('node:path'),sessions=new Map(),attempts=new Map()
const dataDir=process.env.SAVE_DIR||path.join(__dirname,'player-saves')
fs.mkdirSync(dataDir,{recursive:true,mode:0o700})
const hashPassword=require('node:util').promisify(crypto.scrypt)
setInterval(()=>{for(let [key,x] of sessions)if(x.exp<Date.now())sessions.delete(key);attempts.clear()},60000).unref()
async function accountAPI(req,res){
 const reply=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(!req.headers['content-type']?.startsWith('application/json'))return reply({error:'JSON required'},400)
 let body=''
 for await(let chunk of req.setEncoding('utf8')){body+=chunk;if(body.length>65536)return reply({error:'Save too large'},413)}
 let {email,password,token,progress,register,name}=JSON.parse(body)
 if(req.url==='/save'){
 let session=sessions.get(token)
 if(!session||session.exp<Date.now())return reply({error:'Sign in again'},401)
 let record=JSON.parse(fs.readFileSync(session.file,'utf8'))
 if(!progress||!Array.isArray(progress.times)||!Array.isArray(progress.parts))return reply({error:'Invalid data'},400)
 record.progress=progress
 fs.writeFileSync(session.file+'.tmp',JSON.stringify(record),{mode:0o600})
 fs.renameSync(session.file+'.tmp',session.file)
 return reply({saved:true})
 }
 let ip=req.socket.remoteAddress,count=(attempts.get(ip)||0)+1;attempts.set(ip,count)
 if(count>25)return reply({error:'Try again in a minute'},429)
 if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||email.length>160||typeof password!=='string'||password.length<8||password.length>128)return reply({error:'Use a valid email and at least 8 password characters.'},400)
 let file=path.join(dataDir,crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex')+'.json')
 let record=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
 if(register){
 if(record)return reply({error:'Email already registered. Choose sign in.'},409)
 if(typeof name!=='string'||!name.trim())return reply({error:'Enter a driver name.'},400)
 let salt=crypto.randomBytes(16).toString('hex')
 record={salt,name:name.trim().slice(0,18),hash:(await hashPassword(password,salt,64)).toString('hex'),progress:null}
 fs.writeFileSync(file,JSON.stringify(record),{flag:'wx',mode:0o600})
 }else if(!record||!crypto.timingSafeEqual(Buffer.from(record.hash,'hex'),await hashPassword(password,record.salt,64)))return reply({error:'Check your email and password or create an account.'},401)
 let key=crypto.randomBytes(32).toString('hex')
 sessions.set(key,{file,exp:Date.now()+86400000})
 reply({token:key,name:record.name,progress:record.progress})
 }catch{reply({error:'Account service unavailable'},400)}
}
const tls=process.env.TLS_CERT&&process.env.TLS_KEY
const host=tls?require('node:https').createServer({cert:fs.readFileSync(process.env.TLS_CERT),key:fs.readFileSync(process.env.TLS_KEY)}):http.createServer()
host.on('request',(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 const origin=req.headers.origin
 if(origin && process.env.PAGES_ORIGIN===origin){
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Vary','Origin')
  res.setHeader('Access-Control-Allow-Credentials','true')
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  res.setHeader('Access-Control-Max-Age','3600')
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 }
 if(req.url==='/health')return res.end('online')
 if(!process.env.SAVE_DIR && ['/account','/save','/accounts-enabled'].includes(req.url)){
  if(req.url==='/accounts-enabled')return res.end('guest')
  res.writeHead(403);return res.end('{"error":"Server saves disabled"}')
 }
 if(req.url==='/accounts-enabled')return res.end('SRX')
 if(req.method==='POST'&&(req.url==='/save'||req.url==='/account'))return accountAPI(req,res)

 if(req.method==='GET'&&['/','/index.html'].includes(req.url.split('?')[0])){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length});return res.end(html)
 }
 if(req.method!=='POST'||req.url!=='/room'||!req.headers['content-type']?.startsWith('application/json')){res.writeHead(404);return res.end()}
 let data=''
 req.on('data',part=>{data+=part;if(data.length>2048)req.destroy()})
 req.on('end',()=>{res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
 try{res.end(JSON.stringify(game(JSON.parse(data))))}catch{res.end('{"error":"Invalid request"}')}})
}).listen(port,'0.0.0.0',()=>{
 console.log('Open '+(tls?'https':'http')+'://localhost:'+port+' on this computer. Friends on the same network can use:')
 for(let x of Object.values(os.networkInterfaces()).flat())if(x.family==='IPv4'&&!x.internal)console.log((tls?'https':'http')+'://'+x.address+':'+port)
})
