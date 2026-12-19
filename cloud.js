/* Magic Planner build: 67 */
/* Firebase is optional: the local application is initialized before this module. */
const persistence=window.MagicPlannerPersistence;
const core=window.PlannerPersistenceCore;
const overlay=document.getElementById('authOverlay');
const form=document.getElementById('authForm');
const errorBox=document.getElementById('authError');
let currentUser=null,auth=null,db=null,api=null,unsubscribe=null,saveTimer=null,writing=false,epoch=0,serverSeen=false,retry=1500,deferred=null,inflight=null;
const status=(kind,text)=>persistence.status(kind,text);
const editing=()=>document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
const plannerDocRef=uid=>api.doc(db,'users',uid,'planner','state');
async function tokenFor(data){
  if(!data?.state)return null;
  const bytes=new TextEncoder().encode(core.canonical(data.state));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return (typeof data.plannerRevision==='string'?data.plannerRevision:'legacy')+':'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function schedule(delay=1200){
  if(!currentUser||!serverSeen||persistence.hasConflict()||saveTimer)return;
  saveTimer=setTimeout(()=>{saveTimer=null;writeCloud()},delay);
}
async function receive(data,observedEpoch){
  if(observedEpoch!==epoch)return;
  const token=await tokenFor(data);if(observedEpoch!==epoch)return;
  if(inflight&&token===inflight.token){persistence.acknowledge(inflight.snapshot,token,inflight.revision);return;}
  const record=persistence.getRecord(),remote=data?.state||null;
  if(editing()&&core.decision(record,remote,token)==='remote'){deferred={data,observedEpoch};return;}
  const action=await persistence.receive(remote,token);
  if(observedEpoch!==epoch)return;
  if(action==='write'){status('sync','Изменения на устройстве ожидают отправки');schedule();}
  else if(action==='same'||action==='remote')status('ok','Синхронизировано');
}
async function writeCloud(){
  if(!currentUser||!api||!serverSeen||writing||persistence.hasConflict())return;
  let record=persistence.getRecord();if(!record.dirty)return;
  const user=currentUser,observedEpoch=epoch,snapshot=window.MagicPlannerBridge.getState();
  if(!core.equal(record.state,snapshot)){persistence.persist(snapshot,false);record=persistence.getRecord();}
  const revision=record.revision;
  const bytes=new TextEncoder().encode(JSON.stringify({state:snapshot})).byteLength;
  if(bytes>900*1024){persistence.reportCloudLimit(bytes);status('error','Облачная копия слишком большая · скачай резервную копию');return;}
  persistence.reportCloudLimit(0);
  const nextRevision=crypto.randomUUID(),nextToken=await tokenFor({state:snapshot,plannerRevision:nextRevision});
  if(currentUser!==user||observedEpoch!==epoch)return;
  writing=true;inflight={token:nextToken,snapshot,revision};status('sync','Сохраняю в облако…');
  try{
    const result=await api.runTransaction(db,async transaction=>{
      const ref=plannerDocRef(user.uid),remote=await transaction.get(ref),data=remote.exists()?remote.data():null;
      const remoteToken=await tokenFor(data);
      const action=core.decision(record,data?.state||null,remoteToken);
      if(action==='conflict'||action==='remote')return {action:'conflict',data};
      if(action==='same')return {action:'same',token:remoteToken};
      transaction.set(ref,{state:snapshot,updatedAt:api.serverTimestamp(),schemaVersion:5,plannerRevision:nextRevision},{mergeFields:['state','updatedAt','schemaVersion','plannerRevision']});
      return {action:'written',token:nextToken};
    });
    if(currentUser!==user||observedEpoch!==epoch)return;
    retry=1500;
    if(result.action==='conflict'){await receive(result.data,observedEpoch);return;}
    persistence.acknowledge(snapshot,result.token,revision);
    status('ok',persistence.getRecord().dirty?'Последние изменения ожидают отправки':'Синхронизировано');
  }catch(error){
    console.warn('Planner cloud write unavailable:',error.code||error.name);
    if(observedEpoch===epoch)status(navigator.onLine?'error':'offline',navigator.onLine?'Облако недоступно · изменения сохранены на устройстве':'Офлайн · изменения сохранены на устройстве');
    retry=Math.min(retry*2,60000);
  }finally{
    writing=false;inflight=null;
    if(currentUser&&persistence.getRecord().dirty)schedule(retry);
  }
}
window.MagicPlannerCloud={queueSave(){
  deferred=null;
  if(!currentUser){status(persistence.hasLocalWriteError()?'error':'offline',persistence.hasLocalWriteError()?'Память устройства недоступна · скачай копию':'Сохранено локально · облако не подключено');return;}
  if(persistence.hasConflict()){status('error','Выбери версию в настройках восстановления');return;}
  if(serverSeen&&!persistence.getRecord().dirty){status('ok','Синхронизировано');return;}
  status(persistence.hasLocalWriteError()?'error':'sync',persistence.hasLocalWriteError()?'Память устройства недоступна · пытаюсь сохранить в облаке':'Сохранено на устройстве · ожидает облака');schedule();
},flush:writeCloud};

/* Student connections remain isolated by authenticated UID and outside planner backups. */
let studentSyncRunning=false,studentSyncTimer=null;
function queueStudentJournalSync(delay=0){
  clearTimeout(studentSyncTimer);if(!currentUser)return;
  studentSyncTimer=setTimeout(()=>{studentSyncTimer=null;syncStudentJournalCloud()},delay);
}
async function syncStudentJournalCloud(){
  if(!currentUser||studentSyncRunning||!api)return;
  const user=currentUser,observedEpoch=epoch,local=readStudentJournalSyncState(user.uid);
  if(local.migrated&&!Object.keys(local.pending).length)return;
  studentSyncRunning=true;setStudentSyncStatus('Синхронизация подключений…');
  try{
    const cloud=await api.runTransaction(db,async transaction=>{
      const ref=plannerDocRef(user.uid),snapshot=await transaction.get(ref);
      const next=mergeStudentJournalCloud(snapshot.data()?.studentJournal,local);
      transaction.set(ref,{studentJournal:next},{mergeFields:['studentJournal']});return next;
    });
    if(currentUser===user&&observedEpoch===epoch){commitStudentJournalSync(cloud,local);setStudentSyncStatus('Подключения синхронизированы.');}
  }catch(error){if(currentUser===user)setStudentSyncStatus('Подключения сохранены на устройстве. Повторю синхронизацию.');}
  finally{studentSyncRunning=false;if(currentUser&&studentJournalNeedsSync(currentUser.uid))queueStudentJournalSync(currentUser===user?15000:0);}
}
window.MagicPlannerStudentCloud={queueSync:()=>queueStudentJournalSync()};

async function connect(){
  try{
    await persistence.ready;
    const [appApi,authApi,storeApi]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js')
    ]);
    api={...authApi,...storeApi};
    const app=appApi.initializeApp({
      apiKey:'AIzaSyDig-md4lVF-lcfDh0XU0GOVcKy-hajE4k',authDomain:'magicplanner-f19c1.firebaseapp.com',projectId:'magicplanner-f19c1',
      storageBucket:'magicplanner-f19c1.firebasestorage.app',messagingSenderId:'509280905708',appId:'1:509280905708:web:c0e1edb87837a8b93ff8c9',measurementId:'G-H8XRBM4HHK'
    });
    auth=api.getAuth(app);db=api.getFirestore(app);
    try{await api.setPersistence(auth,api.browserLocalPersistence)}catch(error){}
    // The durable local outbox owns offline edits; Firestore caching assists reads.
    try{await api.enableIndexedDbPersistence(db)}catch(error){}
    api.onAuthStateChanged(auth,async user=>{
      const observedEpoch=++epoch;
      unsubscribe?.();unsubscribe=null;clearTimeout(saveTimer);saveTimer=null;clearTimeout(studentSyncTimer);studentSyncTimer=null;
      currentUser=user||null;serverSeen=false;deferred=null;
      setStudentJournalAccount(user?.uid||'');
      await persistence.switchAccount(user?.uid||null);if(observedEpoch!==epoch)return;
      overlay?.classList.add('hidden');
      if(!user){status('offline','Локальный режим · облако не подключено');return;}
      status('sync','Проверяю версию облака…');
      unsubscribe=api.onSnapshot(plannerDocRef(user.uid),{includeMetadataChanges:true},async snap=>{
        if(currentUser!==user||observedEpoch!==epoch||snap.metadata.hasPendingWrites||snap.metadata.fromCache)return;
        serverSeen=true;
        if(snap.exists())receiveStudentJournalCloud(snap.data().studentJournal);
        try{await receive(snap.exists()?snap.data():null,observedEpoch);queueStudentJournalSync();}
        catch(error){console.warn('Invalid planner cloud state:',error.name,error.message);status('error','Версия облака не прочитана · локальные данные сохранены');}
      },error=>{console.warn('Planner cloud access:',error.code);if(observedEpoch===epoch)status('error','Нет доступа к облаку · работаю локально');});
    });
    return true;
  }catch(error){
    console.warn('Planner local mode:',error.code||error.name);
    status('offline','Локальный режим · облако недоступно');errorBox.textContent='Облачное подключение недоступно. Планер работает локально; можно повторить подключение позже.';return false;
  }
}
let connecting=null;
function ensureConnection(){if(auth)return Promise.resolve(true);if(!connecting)connecting=connect().finally(()=>{connecting=null});return connecting;}
form?.addEventListener('submit',async event=>{
  event.preventDefault();errorBox.textContent='';
  if(!await ensureConnection())return;
  try{status('sync','Вхожу…');await api.signInWithEmailAndPassword(auth,document.getElementById('authEmail').value.trim(),document.getElementById('authPassword').value);document.getElementById('authPassword').value='';}
  catch(error){const map={'auth/invalid-credential':'Неверный email или пароль.','auth/invalid-email':'Проверь email.','auth/too-many-requests':'Слишком много попыток. Попробуй позже.','auth/network-request-failed':'Нет соединения с облаком.'};errorBox.textContent=map[error.code]||'Не удалось войти. Можно продолжить локально.';status('error','Вход не выполнен · локальные данные сохранены');}
});
const cloudStatus=document.getElementById('cloudStatus');
cloudStatus?.addEventListener('click',async()=>{
  if(!currentUser){overlay?.classList.remove('hidden');return;}
  if(confirm('Аккаунт: '+currentUser.email+'\n\nОтключить облако на этом устройстве? Несинхронизированная копия останется в памяти этого аккаунта.')){await writeCloud();await api.signOut(auth);}
});
cloudStatus?.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cloudStatus.click();}});
document.addEventListener('focusout',()=>setTimeout(()=>{if(deferred&&!editing()){const pending=deferred;deferred=null;receive(pending.data,pending.observedEpoch).catch(()=>status('error','Не удалось применить облачную версию'));}},0));
document.addEventListener('visibilitychange',()=>{if(document.hidden)writeCloud();});
window.addEventListener('pagehide',()=>writeCloud());
window.addEventListener('offline',()=>status('offline','Офлайн · изменения сохраняются на устройстве'));
window.addEventListener('online',()=>{if(!auth)ensureConnection();else{queueStudentJournalSync();schedule(0);}});
ensureConnection();

// Keep journal requests tied to the active Planner login.
window.plannerLessonToken=async uid=>{
  const user=currentUser;
  if(!user || user.uid!==uid)throw Error('Войдите в Планнер');
  const token=await user.getIdToken();
  if(user!==currentUser)throw Error('Аккаунт изменился');
  return token;
};
