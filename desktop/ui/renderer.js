'use strict';
const $=id=>document.getElementById(id);
const icons={unplug:'M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4m5-12 5 5-5 5M9 12h11',link:'M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l2-2',copy:'M9 9h12v12H9V9M5 15H3V3h12v2',sliders:'M4 6h8m4 0h4M4 12h2m4 0h10M4 18h10m4 0h2 M12 3v6M6 9v6m8 0v6',plug:'m8 2 0 5m8-5v5M6 7h12v3a6 6 0 0 1-12 0V7m6 9v6',plus:'M12 5v14M5 12h14',refresh:'M20 8a8 8 0 1 0 0 8M20 3v5h-5',search:'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',database:'M20 6c0 2-4 4-8 4S4 8 4 6s4-4 8-4 8 2 8 4M4 6v12c0 2 4 4 8 4s8-2 8-4V6M4 12c0 2 4 4 8 4s8-2 8-4',grid:'M3 3h7v7H3V3m11 0h7v7h-7V3M3 14h7v7H3v-7m11 0h7v7h-7v-7',terminal:'m5 7 5 5-5 5m8 0h6',arrow:'M5 12h14m-5-5 5 5-5 5',book:'M12 5c-3-2-6-2-10-2v16c4 0 7 0 10 2m0-16c3-2 6-2 10-2v16c-4 0-7 0-10 2V5',documents:'M7 3h10l4 4v14H7V3M17 3v5h4M3 7v14m8-9h6m-6 4h6',index:'M5 4v16m5-16v16m5-16v16m4-16v16',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',table:'M3 3h18v18H3V3m0 6h18M9 3v18M3 15h18',code:'m8 5-7 7 7 7m8-14 7 7-7 7m-3-16-2 18',chevronLeft:'m14 6-6 6 6 6',chevronRight:'m9 6 6 6-6 6',chevronDown:'m6 9 6 6 6-6',play:'m7 3 14 9-14 9V3',history:'M3 10a9 9 0 1 1 2 8M3 3v7h7m2-3v6l4 2',close:'m6 6 12 12M6 18 18 6',collection:'M4 5h16v14H4V5m0 4h16m-12 4h8m-8 3h5'};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[name]||icons.database);svg.append(p);return svg;}
document.querySelectorAll('[data-icon]').forEach(e=>e.append(icon(e.dataset.icon)));
const state={connected:false,info:null,databases:[],collections:[],database:'',collection:'',rows:[],page:0,truncated:false,view:'table',tab:'documents',busy:0,history:[],historyIndex:0,documentMode:'view',selected:null};
let toastTimer;
function toast(message,error=false){$('toast').textContent=message;$('toast').className=error?'error':'';$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,error?10000:4500);}
async function api(action,payload){const response=await window.bsonlite.request(action,payload);if(!response.ok)throw new Error(response.error);return response.value;}
function status(text){$('status').replaceChildren();const dot=document.createElement('span');dot.className='status-idle';$('status').append(dot,document.createTextNode(text));}
async function task(label,fn){if(state.busy)return;state.busy++;document.body.classList.add('busy');status(label);updateButtons();try{await fn();status(state.connected?'Connected · '+state.database:'Ready to connect');}catch(e){toast(e.message,true);status('Operation failed');}finally{state.busy--;document.body.classList.remove('busy');updateButtons();}}
function writable(){return state.connected&&!state.info.readOnly&&state.info.allowWrites;}
function updateButtons(){for(const id of ['connect','disconnect','refresh','run','find','saveConnection','createCollection','insert','indexesTab','documentsTab','export','saveDocument','deleteDocument','previous','next'])$(id).disabled=!!state.busy;for(const id of ['refresh','run','createCollection'])$(id).disabled||= !state.connected;$('saveConnection').disabled||=!state.connected;for(const id of ['find','indexesTab','documentsTab','export'])$(id).disabled||=!state.collection;for(const id of ['insert','saveDocument','deleteDocument'])$(id).disabled||=!writable()||!state.collection;$('createCollection').disabled||=!writable();$('previous').disabled||=state.page===0||state.tab!=='documents';$('next').disabled||=!state.truncated||state.tab!=='documents';}
function options(){return{uri:$('uri').value,readOnly:$('readOnly').checked,database:$('defaultDatabase').value,tlsCAFile:$('caFile').value,tlsCertificateKeyFile:$('certFile').value};}
function applyProfile(p){manualConnection=true;$('localConnections').value='';$('uri').value=p.uri||'';$('defaultDatabase').value=p.database||'';$('readOnly').checked=p.readOnly!==false;$('caFile').value=p.tlsCAFile||'';$('certFile').value=p.tlsCertificateKeyFile||'';}
function textValue(v){if(v===null)return'null';if(v===undefined)return'—';if(typeof v!=='object')return String(v);if(v.$oid)return v.$oid;if(v.$date)return typeof v.$date==='object'?new Date(Number(v.$date.$numberLong)).toISOString():v.$date;for(const key of ['$numberInt','$numberDouble','$numberLong','$numberDecimal'])if(v[key]!==undefined)return v[key];return JSON.stringify(v);}
function resultData(result){return JSON.parse(result.text);}
function label(text){
  const span=document.createElement('span');
  span.className='truncate';
  span.textContent=text;
  return span;
}
function renderTree(){const tree=$('tree');tree.replaceChildren();const search=$('collectionSearch').value.toLowerCase();for(const db of state.databases){const group=document.createElement('div'),b=document.createElement('button');b.className='db-button';const chevron=icon(db.name===state.database?'chevronDown':'chevronRight');chevron.classList.add('db-chevron');b.title=db.name;b.append(chevron,icon('database'),label(db.name));b.addEventListener('click',()=>task('Loading collections…',()=>selectDatabase(db.name)));group.append(b);if(db.name===state.database){const names=state.collections.filter(c=>c.name.toLowerCase().includes(search));for(const c of names){const button=document.createElement('button');button.className='collection-button'+(c.name===state.collection?' selected':'');button.append(icon('collection'),label(c.name));button.title=c.name;button.addEventListener('click',()=>task('Loading documents…',()=>selectCollection(c.name)));group.append(button);}if(!names.length){const empty=document.createElement('p');empty.className='collection-empty';empty.textContent=search?'No matching collections':'No collections yet';group.append(empty);}}tree.append(group);}}
async function selectDatabase(name){const result=await api('collections',{database:name});state.database=name;state.collections=resultData(result).sort((a,b)=>a.name.localeCompare(b.name));state.collection='';state.rows=[];state.page=0;state.truncated=false;renderTree();updateWorkspace();if(state.collections.length)await selectCollection(state.collections[0].name);else renderData();}
async function selectCollection(name){state.collection=name;state.page=0;state.tab='documents';$('filter').value='{}';$('sort').value='{_id: 1}';renderTree();updateWorkspace();await browse();}
async function refresh(){const result=await api('databases');state.databases=resultData(result).sort((a,b)=>a.name.localeCompare(b.name));if(!state.databases.some(x=>x.name===state.database))state.databases.unshift({name:state.database});await selectDatabase(state.database);}
function updateWorkspace(){
  document.body.classList.toggle('connected',state.connected);
  if(!state.connected)syncWelcome();
  setConsoleVisible(consolePreference ?? state.connected);
  $('collectionTitle').title=state.collection;
  $('breadcrumb').title=state.database;
  $('welcome').hidden=state.connected;$('browser').hidden=!state.connected;$('disconnect').hidden=!state.connected;$('connectLabel').textContent=state.connected?'Reconnect':'Connect';$('connectionState').textContent=state.connected?state.database:'No active connection';$('connectionKind').textContent=state.connected?state.info.kind:'Ready when you are';$('connectionLed').classList.toggle('connected',state.connected);$('breadcrumb').textContent=state.connected?state.database:'Overview';$('editorDatabase').textContent=state.connected?state.database:'Not connected';$('collectionTitle').textContent=state.collection||'Choose a collection';$('readOnlyBadge').textContent=writable()?'WRITES ENABLED':'READ ONLY';$('readOnlyBadge').classList.toggle('writes',writable());$('modeStatus').textContent=state.connected?(writable()?'Writes enabled':'Read-only'):'Read-only by default';$('documentsTab').classList.toggle('active',state.tab==='documents');$('indexesTab').classList.toggle('active',state.tab==='indexes');$('filterRow').hidden=state.tab!=='documents';$('insert').hidden=state.tab!=='documents';updateButtons();}
async function connect(){const info=await api('connect',options());state.connected=true;state.info=info;state.database=info.database;state.collection='';state.rows=[];state.history=[];state.historyIndex=0;state.page=0;state.truncated=false;$('output').textContent='// Connected. Select a collection or run a query.';$('output').className='';$('queryTiming').textContent='Waiting for a query';updateWorkspace();await refresh();toast('Connected to '+state.database);}
async function browse(){if(!state.collection)return;const result=await api('browse',{collection:state.collection,page:state.page,filter:$('filter').value,sort:$('sort').value});state.rows=resultData(result);state.truncated=result.truncated;state.lastMilliseconds=result.milliseconds;renderData();}
function renderData(){const area=$('dataArea');area.replaceChildren();area.scrollTop=0;$('documentsTab').classList.toggle('active',state.tab==='documents');$('indexesTab').classList.toggle('active',state.tab==='indexes');$('filterRow').hidden=state.tab!=='documents';$('documentCount').textContent=state.tab==='documents'?String(state.rows.length):'—';$('pageLabel').textContent='Page '+(state.page+1);$('resultSummary').textContent=state.collection?`${state.rows.length} ${state.tab==='indexes'?'indexes':'documents'}${state.truncated?' · more available':''}${state.lastMilliseconds!==undefined?' · '+state.lastMilliseconds+' ms':''}`:'Choose a collection to browse';
  if(!state.rows.length){const empty=document.createElement('div');empty.className='data-placeholder';empty.append(icon('documents'),document.createTextNode(state.collection?'No documents found. Try another filter or insert a document.':'Choose a collection from the explorer.'));area.append(empty);updateButtons();return;}
  if(state.view==='json'){const pre=document.createElement('pre');pre.textContent=JSON.stringify(state.rows,null,2);area.append(pre);return;}
  const columns=[...new Set(state.rows.flatMap(row=>Object.keys(row)))].slice(0,12);if(columns.includes('_id'))columns.splice(columns.indexOf('_id'),1),columns.unshift('_id');
  const table=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');for(const key of ['#',...columns]){const th=document.createElement('th');th.textContent=key;tr.append(th);}head.append(tr);table.append(head);const body=document.createElement('tbody');state.rows.forEach((row,i)=>{const tr=document.createElement('tr');if(state.tab==='documents'){tr.dataset.row=String(i);tr.title='Open document';tr.tabIndex=0;tr.addEventListener('click',()=>openDocument(row));tr.addEventListener('keydown',e=>{if(e.key==='Enter')openDocument(row);});}const no=document.createElement('td');no.className='row-number';no.textContent=String(state.page*25+i+1);tr.append(no);for(const key of columns){const td=document.createElement('td');const value=row[key];
    td.textContent=textValue(value);
    if(value===null||value===undefined)td.className='missing';
    else if(typeof value==='boolean')td.className=value?'true':'false';
    else if(typeof value==='number')td.className='number';
    else if(value.$oid||value.$date)td.className='bson';
    td.title=td.textContent;tr.append(td);}body.append(tr);});table.append(body);area.append(table);updateButtons();}
function openDocument(row){state.selected=row;state.documentMode='replace';$('documentDialogTitle').textContent=writable()?'Edit document':'Document details';$('documentEditor').value=JSON.stringify(row,null,2);$('documentEditor').readOnly=!writable();$('saveDocument').hidden=!writable();$('deleteDocument').hidden=!writable()||!Object.hasOwn(row,'_id');$('saveDocument').textContent='Save changes';$('documentHint').textContent='Extended JSON preserves BSON types. The document _id must remain unchanged.';$('documentDialog').showModal();}
function openInsert(){state.selected=null;state.documentMode='insert';$('documentDialogTitle').textContent='Insert document';$('documentEditor').value='{\n  "name": ""\n}';$('documentEditor').readOnly=false;$('saveDocument').hidden=false;$('deleteDocument').hidden=true;$('saveDocument').textContent='Insert document';$('documentHint').textContent='Enter a JSON document or an array of documents. An _id is generated if omitted.';$('documentDialog').showModal();}
function promptName(title,text){return new Promise(resolve=>{$('promptTitle').textContent=title;$('promptText').textContent=text;$('promptInput').value='';const dialog=$('promptDialog');const close=()=>{dialog.removeEventListener('close',close);resolve(dialog.returnValue==='submit'?$('promptInput').value.trim():null);};dialog.addEventListener('close',close);dialog.returnValue='';dialog.showModal();$('promptInput').focus();});}
function confirmDelete(){return new Promise(resolve=>{const dialog=$('confirmDialog');const close=()=>{dialog.removeEventListener('close',close);resolve(dialog.returnValue==='yes');};dialog.addEventListener('close',close);dialog.returnValue='';dialog.showModal();});}
async function loadProfiles(){const response=await api('profiles');$('savedConnections').replaceChildren();if(!response.items.length){const p=document.createElement('p');p.className='muted small sidebar-note';p.textContent=response.canSave?'No saved connections.':'Connections stay in this session.';$('savedConnections').append(p);}for(const profile of response.items){const row=document.createElement('div');row.className='saved-item';const b=document.createElement('button');b.append(icon('plug'),label(profile.name));b.title=profile.name;b.addEventListener('click',()=>task('Connecting…',async()=>{applyProfile(await api('loadProfile',{id:profile.id}));await connect();}));const del=document.createElement('button');del.className='icon-button profile-delete';del.title='Remove saved connection';del.setAttribute('aria-label','Remove '+profile.name);del.append(icon('close'));del.addEventListener('click',()=>task('Removing saved connection…',async()=>{await api('deleteProfile',{id:profile.id});await loadProfiles();}));row.append(b,del);$('savedConnections').append(row);}}
$('connect').addEventListener('click',()=>task('Connecting…',connect));
$('uri').addEventListener('keydown',e=>{if(e.key==='Enter')task('Connecting…',connect);});
$('copyURL').addEventListener('click',()=>task('Copying connection URL…',async()=>{await api('copyURL',{uri:$('uri').value});toast('Connection URL copied.');}));
$('disconnect').addEventListener('click',()=>task('Disconnecting…',async()=>{await api('disconnect');state.connected=false;state.info=null;state.database='';state.collection='';state.rows=[];state.databases=[];state.collections=[];state.history=[];$('tree').replaceChildren(initialTree.cloneNode(true));$('output').textContent='// Disconnected.';$('output').className='';updateWorkspace();}));
$('options').addEventListener('click',()=>$('optionsDialog').showModal());
$('applyOptions').addEventListener('click',()=>{$('optionsDialog').close();if(state.connected)task('Applying connection options…',connect);else toast('Options applied. Paste a URL and connect.');});
for(const[id,input]of[['pickCA','caFile'],['pickCert','certFile']])$(id).addEventListener('click',()=>task('Selecting certificate…',async()=>{const file=await api('pickCertificate');if(file)$(input).value=file;}));
$('clearCA').addEventListener('click',()=>$('caFile').value='');$('clearCert').addEventListener('click',()=>$('certFile').value='');
for(const id of ['helpLink','connectionGuide'])$(id).addEventListener('click',()=>$('helpDialog').showModal());
$('workspaceLink').addEventListener('click',()=>$('uri').focus());
$('refresh').addEventListener('click',()=>task('Refreshing databases…',refresh));$('collectionSearch').addEventListener('input',renderTree);
$('saveConnection').addEventListener('click',()=>task('Saving connection…',async()=>{const profileState=await api('profiles');if(!profileState.canSave)throw new Error('Encrypted storage is unavailable. Use a session connection.');const name=await promptName('Save connection','Connection name');if(!name)return;await api('saveProfile',{name,options:options()});await loadProfiles();toast('Connection saved using encrypted system storage. App links change when their host app restarts.');}));
$('find').addEventListener('click',()=>task('Finding documents…',async()=>{state.page=0;await browse();}));for(const id of ['filter','sort'])$(id).addEventListener('keydown',e=>{if(e.key==='Enter')$('find').click();});
$('previous').addEventListener('click',()=>task('Loading previous page…',async()=>{state.page--;await browse();}));$('next').addEventListener('click',()=>task('Loading next page…',async()=>{state.page++;await browse();}));
for(const [id,view]of[['tableView','table'],['jsonView','json']])$(id).addEventListener('click',()=>{state.view=view;$('tableView').classList.toggle('selected',view==='table');$('jsonView').classList.toggle('selected',view==='json');renderData();});
$('documentsTab').addEventListener('click',()=>task('Loading documents…',async()=>{state.tab='documents';updateWorkspace();await browse();}));
$('indexesTab').addEventListener('click',()=>task('Loading indexes…',async()=>{const result=await api('indexes',{collection:state.collection});state.tab='indexes';state.rows=resultData(result);state.truncated=false;state.lastMilliseconds=result.milliseconds;updateWorkspace();renderData();}));
$('export').addEventListener('click',()=>task('Exporting result…',async()=>{if((await api('export')).saved)toast('Shown results exported as Extended JSON.');}));
$('insert').addEventListener('click',openInsert);
$('saveDocument').addEventListener('click',()=>task('Saving document…',async()=>{await api('write',{operation:state.documentMode,collection:state.collection,document:$('documentEditor').value,id:state.selected?JSON.stringify(state.selected._id):undefined});$('documentDialog').close();await browse();toast(state.documentMode==='insert'?'Document inserted.':'Document updated.');}));
$('deleteDocument').addEventListener('click',()=>task('Deleting document…',async()=>{if(!await confirmDelete())return;await api('write',{operation:'delete',collection:state.collection,id:JSON.stringify(state.selected._id)});$('documentDialog').close();await browse();toast('Document deleted.');}));
$('createCollection').addEventListener('click',()=>task('Creating collection…',async()=>{const name=await promptName('Create collection','Collection name');if(!name)return;await api('createCollection',{name});state.collections=resultData(await api('collections',{database:state.database}));await selectCollection(name);toast('Collection created.');}));
// Highlight short JSON results with text nodes. Large results stay plain to bound DOM work.
function showQueryResult(result){
  const output=$('output'), data=resultData(result), text=result.text;
  if(typeof data==='string'||text.length>32000){
    output.textContent=typeof data==='string'?data:text;
    return;
  }
  const fragment=document.createDocumentFragment();
  let pos=0;
  for(const match of text.matchAll(/"(?:\\.|[^"\\])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)){
    const token=document.createElement('span');
    token.textContent=match[0];
    token.className=match[0].endsWith(':')?'key':match[0][0]==='"'?'string':'literal';
    fragment.append(text.slice(pos,match.index),token);
    pos=match.index+match[0].length;
  }
  fragment.append(text.slice(pos));
  output.replaceChildren(fragment);
}
$('run').addEventListener('click',()=>task('Running query…',async()=>{const source=$('query').value.trim();if(!source)return;consolePreference=true;setConsoleVisible(true);state.history.push(source);state.history=state.history.slice(-50);state.historyIndex=state.history.length;try{const result=await api('query',{source});showQueryResult(result);$('output').className='has-result';$('queryTiming').textContent=result.milliseconds+' ms'+(result.truncated?' · result capped':'');if(result.database!==state.database){state.database=result.database;state.collection="";state.collections=[];state.rows=[];updateWorkspace();renderData();await selectDatabase(result.database);}}catch(e){$('output').textContent=e.message;$('output').className='has-error';$('queryTiming').textContent='Query failed';throw e;}}));
$('history').addEventListener('click',()=>{if(!state.history.length){toast('Query history is kept for this connection session.');return;}state.historyIndex=(state.historyIndex-1+state.history.length)%state.history.length;$('query').value=state.history[state.historyIndex];syncLines();$('query').focus();});
$('clearConsole').addEventListener('click',()=>{$('output').textContent='// Output cleared.';$('output').className='';$('queryTiming').textContent='Waiting for a query';});
let consolePreference;
const pane=$('console'), divider=$('consoleResize');
function syncLines(){
  const query=$('query'), numbers=$('lineNumbers');
  const count=query.value.split('\n').length;
  if(numbers.dataset.count!==String(count)){
    numbers.dataset.count=String(count);
    numbers.textContent=Array.from({length:count},(_,i)=>i+1).join('\n');
  }
  numbers.scrollTop=query.scrollTop;
}
$('query').addEventListener('input',syncLines);
$('query').addEventListener('scroll',syncLines);
function setConsoleVisible(visible){
  pane.hidden=!visible;
  $('consoleToggle').setAttribute('aria-expanded',String(visible));
  if(visible)syncLines();
}
$('consoleToggle').addEventListener('click',()=>{
  consolePreference=pane.hidden;
  setConsoleVisible(consolePreference);
  if(consolePreference)$('query').focus();
});
const minimum=150;
function maximum(){return Math.max(minimum,Math.floor(pane.parentElement.clientHeight*.52));}
function resizeConsole(height){
  if(height===undefined)pane.style.removeProperty('height');
  else pane.style.height=Math.max(minimum,Math.min(maximum(),height))+'px';
}
new ResizeObserver(()=>{
  if(pane.hidden)return;
  divider.setAttribute('aria-valuemin',minimum);
  divider.setAttribute('aria-valuemax',maximum());
  divider.setAttribute('aria-valuenow',pane.offsetHeight);
}).observe(pane);
let grab;
divider.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  grab=e.clientY+pane.offsetHeight;
  divider.setPointerCapture(e.pointerId);
});
divider.addEventListener('pointermove',e=>{
  if(divider.hasPointerCapture(e.pointerId))resizeConsole(grab-e.clientY);
});
divider.addEventListener('dblclick',()=>resizeConsole());
divider.addEventListener('keydown',e=>{
  const keys={ArrowUp:pane.offsetHeight+20,ArrowDown:pane.offsetHeight-20,Home:minimum,End:maximum(),Enter:undefined};
  if(Object.hasOwn(keys,e.key)){e.preventDefault();resizeConsole(keys[e.key]);}
});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='/'&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('consoleToggle').click();
  }
});
$('promptForm').addEventListener('submit',e=>{e.preventDefault();$('promptDialog').close('submit');});$('promptCancel').addEventListener('click',()=>$('promptDialog').close('cancel'));
$('confirmForm').addEventListener('submit',e=>{e.preventDefault();$('confirmDialog').close('yes');});$('confirmCancel').addEventListener('click',()=>$('confirmDialog').close('no'));
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('uri').focus();}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!document.querySelector('dialog[open]')){e.preventDefault();$('run').click();}});
document.querySelectorAll('dialog form[method="dialog"]').forEach(form=>form.addEventListener('submit',e=>{if(state.busy)e.preventDefault();}));
const initialTree=$('tree').firstElementChild.cloneNode(true);
let localConnections=[], lastDiscovery='', lastAutoURI='', manualConnection=false, discoveryBusy=false;
async function syncDiscovery(){
  if(discoveryBusy||state.busy)return;discoveryBusy=true;
  try{
    const items=await api('discover');const signature=JSON.stringify(items.map(x=>[x.id,x.uri]));
    if(signature===lastDiscovery)return;lastDiscovery=signature;localConnections=items;
    const picker=$('localConnections'),selected=picker.value;picker.replaceChildren();
    const custom=document.createElement('option');custom.value='';custom.textContent=items.length?'Other connection…':'No running BsonLite app';picker.append(custom);
    for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=item.name+' · '+item.appName;picker.append(option);}
    if(!manualConnection&&!state.connected){const item=items.find(x=>x.id===selected)||items[0];if(item){picker.value=item.id;$('uri').value=item.uri;lastAutoURI=item.uri;status('Database found · '+item.name);}else{if($('uri').value===lastAutoURI)$('uri').value='';lastAutoURI='';status('Waiting for your BsonLite app');}}
    else picker.value=items.some(x=>x.id===selected)?selected:'';
    syncWelcome();
  }catch{}finally{discoveryBusy=false;}
}
function syncWelcome(){
  const item=localConnections.find(x=>x.id===$('localConnections').value);
  $('welcomeTitle').textContent=item?item.name+' is ready':'Connect to a database';
  $('welcomeDescription').textContent=item?'Your app is running. Connect to browse collections and run queries.':'Start your BsonLite app to discover it here, or enter a connection URL above.';
  $('welcomeConnect').firstChild.textContent=$('uri').value.trim()?'Connect to database':'Connection help';
}
$('uri').addEventListener('input',()=>{manualConnection=true;$('localConnections').value='';syncWelcome();});
$('localConnections').addEventListener('change',()=>{const item=localConnections.find(x=>x.id===$('localConnections').value);manualConnection=!item;if(item){$('uri').value=item.uri;lastAutoURI=item.uri;toast(item.name+' selected. Click Connect.');}else{$('uri').value='';$('uri').focus();}syncWelcome();});
$('welcomeConnect').addEventListener('click',()=>{if($('uri').value.trim())$('connect').click();else $('helpDialog').showModal();});
setInterval(syncDiscovery,3500);
api('appInfo').then(info=>{$('appVersion').textContent='v'+info.version;}).catch(()=>{});
updateWorkspace();loadProfiles().catch(e=>toast(e.message,true));syncDiscovery();
